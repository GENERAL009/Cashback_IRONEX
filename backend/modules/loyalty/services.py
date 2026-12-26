from datetime import date, datetime, timedelta
from uuid import UUID

from django.db import transaction
from django.db.models import BigIntegerField, Count, Max, OuterRef, Subquery, Sum
from django.db.models.functions import Coalesce, TruncDate
from django.utils import timezone

from modules.audit.services import record
from modules.core.errors import AppError
from modules.core.services import get_setting
from modules.core.timeutils import day_start
from modules.notifications.services import publish

from .models import CoinEntry, CoinGrant, CoinKind, Level, Wallet

# Korxona bergan coin: qo'lda berilgani, tuzatishlari va eski avtomatik cashback.
# Promokod, ruletka va reyting mukofoti bunga kirmaydi
GRANTED_KINDS = (
    CoinKind.GRANT,
    CoinKind.ADJUSTMENT,
    CoinKind.CASHBACK,
    CoinKind.CASHBACK_REVERSAL,
)


# --- O'qish uchun ifodalar (boshqa modullar ro'yxatlarida ham ishlatiladi) ----------------


def _sum(queryset, field: str):
    totals = queryset.order_by().values("usta").annotate(total=Sum(field)).values("total")
    return Coalesce(Subquery(totals, output_field=BigIntegerField()), 0)


def granted_entries(since: datetime | None = None, until: datetime | None = None):
    entries = CoinEntry.objects.filter(kind__in=GRANTED_KINDS)
    if since:
        entries = entries.filter(created_at__gte=since)
    return entries.filter(created_at__lt=until) if until else entries


def granted_expression(since: datetime | None = None, until: datetime | None = None):
    """Usta so'rovlari uchun: korxona bergan coin."""
    return _sum(granted_entries(since, until).filter(usta=OuterRef("pk")), "amount")


def window_expression():
    """Usta so'rovlari uchun: bosqich shu coinga qarab belgilanadi."""
    return granted_expression(_window_start())


def list_levels(include_inactive: bool = False):
    # Tartib ochiq yoziladi: guruhlangan so'rovda Meta.ordering ishlamaydi
    levels = Level.objects.order_by("position").annotate(usta_count=Count("ustas"))
    return levels if include_inactive else levels.filter(is_active=True)


def coin_entries():
    """Hamyon tarixi."""
    return CoinEntry.objects.order_by("-created_at", "-id")


def first_level() -> Level:
    return Level.objects.filter(is_active=True).order_by("position").first()


# --- Hamyon -------------------------------------------------------------------------------


def open_wallet(usta_id: UUID) -> Wallet:
    return Wallet.objects.create(usta_id=usta_id)


def lock_wallet(usta_id: UUID) -> Wallet:
    """Ustaning mukofotlariga tegadigan har bir amal avval shu qatorni qulflaydi (docs 5.8)."""
    return Wallet.objects.select_for_update().get(usta_id=usta_id)


def ensure_not_negative(usta_id: UUID) -> None:
    if lock_wallet(usta_id).balance < 0:
        raise AppError("negative_balance", "Balans manfiy. Korxona bilan bog'laning")


@transaction.atomic
def post_coins(
    *,
    usta_id: UUID,
    amount: int,
    kind: CoinEntry.Kind,
    idempotency_key: str,
    ref_type: str = "",
    ref_id: UUID | None = None,
    comment: str = "",
    created_by=None,
) -> CoinEntry:
    """Balansni o'zgartiradigan yagona yo'l (docs 5.8).

    Bir xil kalit bilan qayta chaqirilsa, eski yozuv qaytadi va coin ikki marta yozilmaydi.
    """
    wallet = lock_wallet(usta_id)

    existing = CoinEntry.objects.filter(idempotency_key=idempotency_key).first()
    if existing:
        if (existing.usta_id, existing.amount, existing.kind) != (usta_id, amount, kind):
            raise AppError("idempotency_conflict", "Bu kalit boshqa amal uchun ishlatilgan")
        return existing

    balance = wallet.balance + amount
    if amount < 0 and balance < 0:
        raise AppError("insufficient_coins", "Coin yetarli emas")

    entry = CoinEntry.objects.create(
        usta_id=usta_id,
        amount=amount,
        kind=kind,
        idempotency_key=idempotency_key,
        balance_after=balance,
        ref_type=ref_type,
        ref_id=ref_id,
        comment=comment,
        created_by=created_by,
    )
    wallet.balance = balance
    wallet.save(update_fields=["balance", "updated_at"])
    return entry


@transaction.atomic
def grant_coins(*, actor, usta_id: UUID, amount: int, reason: str) -> CoinGrant:
    """Admin ustaga coin beradi yoki adashib berganini qaytarib oladi (docs 2.3).

    Coin va bosqich birga yoziladi yoki hech biri yozilmaydi.
    """
    lock_wallet(usta_id)
    grant = CoinGrant.objects.create(
        usta_id=usta_id, amount=amount, reason=reason, created_by=actor
    )
    entry = post_coins(
        usta_id=usta_id,
        amount=amount,
        kind=CoinKind.GRANT if amount > 0 else CoinKind.ADJUSTMENT,
        idempotency_key=f"grant:{grant.pk}",
        ref_type="coin_grant",
        ref_id=grant.pk,
        comment=reason,
        created_by=actor,
    )
    _sync_level(grant.usta, amount)
    after = {"amount": amount, "balance": entry.balance_after, "reason": reason}
    record(actor=actor, action="coins.granted", obj=grant, after=after)
    publish("coins.granted", grant_id=str(grant.pk))
    return grant


def find_wallet_mismatches() -> list[dict]:
    """Hamyon balansi yozuvlar yig'indisiga teng bo'lishi shart (docs 4.10)."""
    ledger = _sum(CoinEntry.objects.filter(usta=OuterRef("usta")), "amount")
    wallets = Wallet.objects.annotate(ledger=ledger).values("usta_id", "balance", "ledger")
    return [row for row in wallets if row["balance"] != row["ledger"]]


# --- Bosqich ------------------------------------------------------------------------------
# `usta.level` ni faqat shu bo'lim o'zgartiradi, doim hamyon qulfi ostida. Coin olinganda
# darhol ko'tariladi, davrdagi coin kamayganda kechasi bittadan tushadi (docs 2.2)


def _window_start(window_days: int | None = None) -> datetime:
    """Davr butun kunlardan iborat, bugun ham kiradi: bosqich kun o'rtasida o'zidan tushmaydi."""
    days = window_days or get_setting("level_window_days")
    return day_start(timezone.localdate() - timedelta(days=days - 1))


def _window_coins(usta_id: UUID) -> int:
    entries = granted_entries(_window_start()).filter(usta_id=usta_id)
    return entries.aggregate(total=Sum("amount", default=0))["total"]


def _active_levels() -> list[Level]:
    return list(Level.objects.filter(is_active=True).order_by("position"))


def _level_for(levels: list[Level], coins: int) -> Level:
    return [level for level in levels if level.min_coins <= max(coins, 0)][-1]


def _set_level(usta, level: Level, dropped_at: date | None = None) -> None:
    usta.level = level
    usta.level_dropped_at = dropped_at
    usta.save(update_fields=["level", "level_dropped_at", "updated_at"])


def _sync_level(usta, granted: int) -> None:
    """Hozirgina `granted` coin yozilgandan keyin."""
    levels, coins = _active_levels(), _window_coins(usta.pk)
    usta.refresh_from_db(fields=["level", "level_dropped_at"])
    target = _level_for(levels, coins)
    if target.position > usta.level.position:
        event = "level.reached"
    elif target.position < min(_level_for(levels, coins - granted).position, usta.level.position):
        # Adashib berilgan coin qaytarildi: u bergan bosqich ham darhol qaytadi
        event = "level.lost"
    else:
        return
    _set_level(usta, target)
    publish(event, usta_id=str(usta.pk), level_id=str(target.pk))


def _wallets_with_levels():
    # Hamyon kaliti ustaniki bilan bir xil, shuning uchun ifoda bu yerda ham ishlaydi
    return Wallet.objects.select_related("usta__level").annotate(window_coins=window_expression())


def drop_levels() -> int:
    """Davrda coini yetmay qolgan ustalar bitta bosqichga tushadi. Tushganlar soni qaytadi.

    Keyingisiga `level_drop_days` kundan keyin tushadi, shuning uchun kuniga necha marta
    chaqirilsa ham natija bir xil.
    """
    levels = _active_levels()
    late = [
        wallet.usta_id
        for wallet in _wallets_with_levels()
        if _level_for(levels, wallet.window_coins).position < wallet.usta.level.position
    ]
    return sum(_drop_level(usta_id, levels) for usta_id in late)


@transaction.atomic
def _drop_level(usta_id: UUID, levels: list[Level]) -> bool:
    usta = lock_wallet(usta_id).usta
    drop = next_drop(usta, levels)
    today = timezone.localdate()
    if drop is None or drop["date"] > today:
        return False
    _set_level(usta, drop["level"], dropped_at=today)
    publish("level.lost", usta_id=str(usta.pk), level_id=str(drop["level"].pk))
    return True


def next_drop(usta, levels: list[Level] | None = None) -> dict | None:
    """Usta boshqa coin olmasa, qaysi kuni qaysi bosqichga tushadi.

    `coins_needed`: shu kungacha yana shuncha coin olsa, bosqichi saqlanadi.
    """
    lower = [
        level for level in (levels or _active_levels()) if level.position < usta.level.position
    ]
    if not lower:
        return None
    window_days = get_setting("level_window_days")
    entries = granted_entries(_window_start(window_days)).filter(usta_id=usta.pk)
    daily = dict(
        entries.annotate(day=TruncDate("created_at"))
        .values("day")
        .annotate(total=Sum("amount"))
        .values_list("day", "total")
    )
    day = timezone.localdate()
    if usta.level_dropped_at:
        day = max(day, usta.level_dropped_at + timedelta(days=get_setting("level_drop_days")))
    while True:
        first_day = day - timedelta(days=window_days - 1)
        coins = sum(total for paid_on, total in daily.items() if paid_on >= first_day)
        # Davr butunlay o'tib ketsa, coins 0 bo'ladi: sikl albatta tugaydi
        if coins < usta.level.min_coins:
            needed = usta.level.min_coins - coins
            return {"date": day, "level": lower[-1], "coins_needed": needed}
        day += timedelta(days=1)


@transaction.atomic
def recalculate_levels() -> None:
    """Admin qoidani o'zgartirdi: hamma darhol yangi qoidadagi bosqichiga o'tadi, xabarsiz."""
    levels = _active_levels()
    list(Wallet.objects.select_for_update().order_by("usta_id"))
    for wallet in _wallets_with_levels():
        target = _level_for(levels, wallet.window_coins)
        if target != wallet.usta.level:
            _set_level(wallet.usta, target)


# --- Bosqich sozlamalari ------------------------------------------------------------------


def _lock_levels() -> dict[UUID, Level]:
    # no_key: coin berish ham shu qatorlarga ishora qiladi, ikkalasi bir-birini kutib qolmasin
    levels = Level.objects.select_for_update(no_key=True).order_by("position")
    return {level.pk: level for level in levels}


def _level_snapshot(level: Level) -> dict:
    fields = ("name", "position", "min_coins", "color", "is_active")
    return {field: getattr(level, field) for field in fields}


def _check_levels() -> None:
    levels = _active_levels()
    if not levels or levels[0].min_coins != 0:
        raise AppError("invalid_levels", "Birinchi bosqich 0 coindan boshlanishi kerak", 422)
    for lower, upper in zip(levels, levels[1:], strict=False):
        if upper.min_coins <= lower.min_coins:
            raise AppError(
                "invalid_levels", f"{upper.name} chegarasi {lower.name} dan katta bo'lsin", 422
            )


def _save_level(actor, level: Level, before: dict | None) -> bool:
    """Bosqichlarni qayta hisoblash kerakmi: nom va rang o'zgarishi qoidaga tegmaydi."""
    level.save()
    after = _level_snapshot(level)
    if before == after:
        return False
    action = "level.updated" if before else "level.created"
    record(actor=actor, action=action, obj=level, before=before, after=after)
    return before is None or any(before[key] != after[key] for key in ("min_coins", "is_active"))


@transaction.atomic
def save_level(*, actor, level_id: UUID | None, changes: dict) -> Level:
    levels = _lock_levels()
    if level_id is None:
        # Qulfdan keyin o'qiladi: kutib turganimizda boshqa admin bosqich qo'shgan bo'lishi mumkin
        position = (Level.objects.aggregate(last=Max("position"))["last"] or 0) + 1
        level, before = Level(position=position), None
    else:
        level = levels.get(level_id)
        if level is None:
            raise AppError("not_found", "Topilmadi", 404)
        before = _level_snapshot(level)
    for field, value in changes.items():
        setattr(level, field, value)
    rules_changed = _save_level(actor, level, before)
    _check_levels()
    if rules_changed:
        recalculate_levels()
    return level


@transaction.atomic
def save_levels(*, actor, rows: list[dict]) -> None:
    """Jadval bitta tugma bilan: chegaralar hammasi yozilgach tekshiriladi."""
    levels = _lock_levels()
    rules_changed = False
    for row in rows:
        level = levels.get(row["id"])
        if level is None:
            raise AppError("not_found", "Topilmadi", 404)
        before = _level_snapshot(level)
        level.min_coins = row["min_coins"]
        rules_changed |= _save_level(actor, level, before)
    _check_levels()
    if rules_changed:
        recalculate_levels()
