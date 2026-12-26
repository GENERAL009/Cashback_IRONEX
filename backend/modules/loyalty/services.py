import logging
from collections.abc import Mapping, Sequence
from datetime import datetime, timedelta
from uuid import UUID

from django.db import transaction
from django.db.models import BigIntegerField, Count, Max, OuterRef, Prefetch, Subquery, Sum
from django.db.models.functions import Coalesce
from django.utils import timezone

from modules.audit.services import record
from modules.core.errors import AppError
from modules.core.services import get_setting
from modules.core.timeutils import day_start
from modules.notifications.services import publish

from . import hooks, rules
from .models import AccrualLine, BallEntry, CashbackAccrual, CashbackRate, CoinEntry, Level, Wallet

logger = logging.getLogger(__name__)
Status = CashbackAccrual.Status


# --- O'qish uchun ifodalar (boshqa modullar ro'yxatlarida ham ishlatiladi) ----------------


def _sum(queryset, field: str):
    totals = queryset.order_by().values("usta").annotate(total=Sum(field)).values("total")
    return Coalesce(Subquery(totals, output_field=BigIntegerField()), 0)


def ball_expression(usta_ref: str = "pk"):
    return _sum(BallEntry.objects.filter(usta=OuterRef(usta_ref)), "amount")


def pending_expression(usta_ref: str = "pk"):
    """Kutilayotgan coin hamyonga yozilmaydi, cashbacklar yig'indisidan olinadi (docs 5.4)."""
    pending = CashbackAccrual.objects.filter(usta=OuterRef(usta_ref), status=Status.PENDING)
    return _sum(pending, "coin_amount")


def base_rate_expression(level_ref: str = "level"):
    rates = CashbackRate.objects.filter(
        level=OuterRef(level_ref), category=None, valid_to=None
    ).values("rate_bps")
    return Subquery(rates)


def list_levels(include_inactive: bool = False):
    """Bosqichlar joriy foizlari va sovg'alari bilan."""
    current = CashbackRate.objects.filter(valid_to=None).exclude(category=None)
    # Tartib ochiq yoziladi: guruhlangan so'rovda Meta.ordering ishlamaydi
    levels = (
        Level.objects.order_by("position")
        .annotate(rate_bps=base_rate_expression("pk"), usta_count=Count("ustas"))
        .prefetch_related(
            Prefetch("rates", current.select_related("category"), to_attr="category_rates"),
            "gifts__gift__image",
        )
    )
    return levels if include_inactive else levels.filter(is_active=True)


def coin_entries():
    """Hamyon tarixi. Cashback va uni qaytarish yozuvida zakaz raqami va mijoz ham bor."""
    order_model = CashbackAccrual._meta.get_field("order").related_model

    def from_order(field: str):
        return Coalesce(
            Subquery(order_model.objects.filter(cashback=OuterRef("ref_id")).values(field)),
            Subquery(order_model.objects.filter(returns=OuterRef("ref_id")).values(field)),
        )

    return CoinEntry.objects.annotate(
        order_number=from_order("number"), client_name=from_order("client__full_name")
    ).order_by("-created_at", "-id")


def ball_total(usta_id: UUID) -> int:
    return BallEntry.objects.filter(usta_id=usta_id).aggregate(total=Sum("amount"))["total"] or 0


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
        raise AppError("negative_balance", "Balans manfiy. Avval keyingi cashback qarzni yopadi")


@transaction.atomic
def post_coins(
    *,
    usta_id: UUID,
    amount: int,
    kind: CoinEntry.Kind,
    idempotency_key: str,
    allow_negative: bool = False,
    ref_type: str = "",
    ref_id: UUID | None = None,
    comment: str = "",
    created_by=None,
) -> CoinEntry:
    """Balansni o'zgartiradigan yagona yo'l (docs 5.8).

    Bir xil kalit bilan qayta chaqirilsa, eski yozuv qaytadi va coin ikki marta yozilmaydi.
    `allow_negative` faqat tovar qaytarilganda ishlatiladi.
    """
    wallet = lock_wallet(usta_id)

    existing = CoinEntry.objects.filter(idempotency_key=idempotency_key).first()
    if existing:
        if (existing.usta_id, existing.amount, existing.kind) != (usta_id, amount, kind):
            raise AppError("idempotency_conflict", "Bu kalit boshqa amal uchun ishlatilgan")
        return existing

    balance = wallet.balance + amount
    if amount < 0 and balance < 0 and not allow_negative:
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
def adjust_coins(*, actor, usta_id: UUID, amount: int, reason: str, key: str) -> CoinEntry:
    entry = post_coins(
        usta_id=usta_id,
        amount=amount,
        kind=CoinEntry.Kind.ADJUSTMENT,
        idempotency_key=f"adjustment:{usta_id}:{key}",
        comment=reason,
        created_by=actor,
    )
    after = {"amount": amount, "balance": entry.balance_after, "reason": reason}
    record(actor=actor, action="wallet.adjusted", obj=entry, after=after)
    return entry


def find_wallet_mismatches() -> list[dict]:
    """Hamyon balansi yozuvlar yig'indisiga teng bo'lishi shart (docs 4.10)."""
    ledger = _sum(CoinEntry.objects.filter(usta=OuterRef("usta")), "amount")
    wallets = Wallet.objects.annotate(ledger=ledger).values("usta_id", "balance", "ledger")
    return [row for row in wallets if row["balance"] != row["ledger"]]


# --- Cashback yaratish --------------------------------------------------------------------


def resolve_rate(usta, category_id: UUID) -> tuple[int, str]:
    """Birinchi mos kelgan qoida: shaxsiy, bosqich va mahsulot turi, bosqich (docs 2.3)."""
    if usta.personal_rate_bps is not None:
        return usta.personal_rate_bps, AccrualLine.RateSource.PERSONAL
    rates = dict(
        CashbackRate.objects.filter(level_id=usta.level_id, valid_to=None).values_list(
            "category_id", "rate_bps"
        )
    )
    if category_id in rates:
        return rates[category_id], AccrualLine.RateSource.CATEGORY
    if None not in rates:
        raise AppError("rate_missing", "Bosqich uchun asosiy foiz belgilanmagan")
    return rates[None], AccrualLine.RateSource.LEVEL


@transaction.atomic
def accrue_order(
    order, *, remaining: Mapping[UUID, int], reasons: Sequence[str] = ()
) -> CashbackAccrual:
    """Bajarilgan va to'liq to'langan zakaz uchun cashback. Zakaz qatorini crm qulflagan bo'ladi.

    `remaining`: zakaz qatori ID si va qaytarilgandan keyin qolgan summa.
    """
    usta_id = order.usta_id
    lock_wallet(usta_id)
    usta = type(order.usta).objects.select_related("level").get(pk=usta_id)
    max_rate = get_setting("max_rate_bps")
    boost_bps, redemption_id = (
        hooks.rate_boosts.current(usta_id) if hooks.rate_boosts else (0, None)
    )

    lines = []
    for item in order.items.filter(cashback_eligible=True):
        base_amount = remaining[item.pk]
        rate, source = resolve_rate(usta, item.category_id)
        rate, promo = rules.split_rate(rate, boost_bps, max_rate)
        lines.append(
            AccrualLine(
                order_item=item,
                base_amount=base_amount,
                rate_bps=rate,
                rate_source=source,
                promo_bps=promo,
                coin_amount=rules.coins_for(base_amount, rate + promo),
            )
        )
    coins = sum(line.coin_amount for line in lines)

    reasons = list(reasons)
    limit = get_setting("operator_approval_limit")
    today = CashbackAccrual.objects.filter(
        usta_id=usta_id, created_at__gte=day_start(timezone.localdate())
    ).exclude(status__in=[Status.CANCELLED, Status.REVERSED])
    if coins > limit:
        reasons.append("limit")
    elif coins + (today.aggregate(total=Sum("coin_amount"))["total"] or 0) > limit:
        reasons.append("daily_limit")

    accrual = CashbackAccrual.objects.create(
        order=order,
        usta_id=usta_id,
        level=usta.level,
        coin_amount=coins,
        ball_amount=rules.ball_for(sum(line.base_amount for line in lines)),
        status=Status.NEEDS_APPROVAL if reasons else Status.PENDING,
        approval_reasons=reasons,
        release_at=timezone.now() + timedelta(days=get_setting("cashback_hold_days")),
    )
    for line in lines:
        line.accrual = accrual
    AccrualLine.objects.bulk_create(lines)
    if redemption_id:
        hooks.rate_boosts.apply(redemption_id, accrual.pk)
    if accrual.status == Status.PENDING:
        publish("cashback.pending", accrual_id=str(accrual.pk))
    return accrual


def _lock_accrual(accrual_id: UUID) -> CashbackAccrual:
    """Qulflar tartibi: avval hamyon, keyin cashback."""
    usta_id = (
        CashbackAccrual.objects.filter(pk=accrual_id).values_list("usta_id", flat=True).first()
    )
    if usta_id is None:
        raise AppError("not_found", "Topilmadi", 404)
    lock_wallet(usta_id)
    return CashbackAccrual.objects.select_for_update().get(pk=accrual_id)


@transaction.atomic
def approve_accrual(*, actor, accrual_id: UUID) -> CashbackAccrual:
    """Kutish muddati zakaz bajarilgan kundan sanaladi, tasdiqlash uni uzaytirmaydi (docs 3.7)."""
    accrual = _lock_accrual(accrual_id)
    if accrual.status != Status.NEEDS_APPROVAL:
        raise AppError("invalid_status", "Bu cashback tasdiq kutmayapti")
    accrual.status = Status.PENDING
    accrual.approved_by = actor
    accrual.save()
    record(
        actor=actor,
        action="cashback.approved",
        obj=accrual,
        after={"coin_amount": accrual.coin_amount, "reasons": accrual.approval_reasons},
    )
    publish("cashback.pending", accrual_id=str(accrual.pk))
    return accrual


@transaction.atomic
def reject_accrual(*, actor, accrual_id: UUID, reason: str) -> CashbackAccrual:
    accrual = _lock_accrual(accrual_id)
    if accrual.status not in (Status.NEEDS_APPROVAL, Status.PENDING):
        raise AppError("invalid_status", "Bu cashbackni endi rad etib bo'lmaydi")
    before = accrual.status
    accrual.status = Status.CANCELLED
    accrual.cancel_reason = reason
    accrual.approved_by = actor
    accrual.save()
    record(
        actor=actor,
        action="cashback.rejected",
        obj=accrual,
        before={"status": before},
        after={"status": accrual.status, "reason": reason},
    )
    publish("cashback.cancelled", accrual_id=str(accrual.pk))
    return accrual


# --- Cashback ochilishi -------------------------------------------------------------------


def due_accrual_ids(now: datetime | None = None) -> list[UUID]:
    due = CashbackAccrual.objects.filter(
        status=Status.PENDING, release_at__lte=now or timezone.now()
    )
    return list(due.order_by("release_at").values_list("pk", flat=True))


@transaction.atomic
def release_accrual(accrual_id: UUID) -> bool:
    """Coin, ball, bosqich va sovg'a birga yoziladi yoki hech biri yozilmaydi (docs 3.7)."""
    accrual = _lock_accrual(accrual_id)
    now = timezone.now()
    if accrual.status != Status.PENDING or accrual.release_at > now:
        return False
    if accrual.coin_amount:
        post_coins(
            usta_id=accrual.usta_id,
            amount=accrual.coin_amount,
            kind=CoinEntry.Kind.CASHBACK,
            idempotency_key=f"accrual:{accrual.pk}:release",
            ref_type="cashback",
            ref_id=accrual.pk,
        )
    accrual.status = Status.AVAILABLE
    accrual.released_at = now
    accrual.save()
    _post_ball(accrual, accrual.ball_amount, f"accrual:{accrual.pk}:release", now)
    publish("cashback.available", accrual_id=str(accrual.pk))
    return True


def _post_ball(accrual: CashbackAccrual, amount: int, key: str, now: datetime) -> None:
    if not amount:
        return
    BallEntry.objects.create(
        usta_id=accrual.usta_id,
        amount=amount,
        accrual=accrual,
        idempotency_key=key,
        effective_at=now,
    )
    _sync_level(accrual.usta)


def _sync_level(usta) -> None:
    """Bosqichni ball bo'yicha yangilaydi. `usta.level` ni faqat shu funksiya o'zgartiradi."""
    usta.refresh_from_db(fields=["level", "level_min_ball"])
    total = ball_total(usta.pk)
    levels = list(Level.objects.filter(is_active=True).order_by("position"))
    position = usta.level.position

    # Bosqich olingan paytdagi chegara bilan solishtiriladi: admin chegarani keyin ko'targan
    # bo'lsa, avval yetgan usta bosqichini yo'qotmaydi (docs 2.2)
    if total < usta.level_min_ball:
        lower = [level for level in levels if level.position < position]
        reached = [level for level in lower if level.min_ball <= total] or lower[:1]
        if not reached:
            return
        new = reached[-1]
        lost = Level.objects.filter(position__gt=new.position).values_list("pk", flat=True)
        _set_level(usta, new)
        if hooks.level_gifts:
            hooks.level_gifts.revoke(usta.pk, list(lost))
        publish("level.lost", usta_id=str(usta.pk), level_id=str(new.pk))
        return

    reached = [level for level in levels if level.position > position and level.min_ball <= total]
    if reached:
        _set_level(usta, reached[-1])
        if hooks.level_gifts:
            hooks.level_gifts.unlock(usta.pk, [level.pk for level in reached])
        publish("level.reached", usta_id=str(usta.pk), level_id=str(reached[-1].pk))


def _set_level(usta, level: Level) -> None:
    usta.level = level
    usta.level_min_ball = level.min_ball
    usta.save(update_fields=["level", "level_min_ball", "updated_at"])


# --- Qaytarish ----------------------------------------------------------------------------


@transaction.atomic
def apply_return(
    *, accrual_id: UUID, return_id: UUID, remaining: Mapping[UUID, int], reason: str, actor
) -> CashbackAccrual:
    """Coin va ballni qolgan summaga moslaydi (docs 2.7). Eski yozuvlar o'zgarmaydi."""
    accrual = _lock_accrual(accrual_id)
    if accrual.status in (Status.CANCELLED, Status.REVERSED):
        return accrual

    lines = list(accrual.lines.all())
    coins = sum(
        rules.coins_for(remaining[line.order_item_id], line.rate_bps + line.promo_bps)
        for line in lines
    )
    rest = sum(remaining[line.order_item_id] for line in lines)
    ball = rules.ball_for(rest)
    coin_delta, ball_delta = coins - accrual.coin_amount, ball - accrual.ball_amount

    released = accrual.status == Status.AVAILABLE
    accrual.coin_amount, accrual.ball_amount = coins, ball
    if rest == 0:
        accrual.status = Status.REVERSED if released else Status.CANCELLED
        accrual.cancel_reason = reason
    accrual.save()

    if released:
        if coin_delta:
            post_coins(
                usta_id=accrual.usta_id,
                amount=coin_delta,
                kind=CoinEntry.Kind.CASHBACK_REVERSAL,
                idempotency_key=f"return:{return_id}",
                allow_negative=True,
                ref_type="order_return",
                ref_id=return_id,
                comment=reason,
                created_by=actor,
            )
        # Ayirma joriy oyga yoziladi: yopilgan oy reytingi o'zgarmaydi
        _post_ball(accrual, ball_delta, f"return:{return_id}", timezone.now())
    if coin_delta:
        publish("cashback.reversed", accrual_id=str(accrual.pk), coins=-coin_delta, reason=reason)
    return accrual


# --- Bosqich va foiz sozlamalari ----------------------------------------------------------


def _level_snapshot(level: Level) -> dict:
    fields = ("name", "position", "min_ball", "color", "is_active")
    return {field: getattr(level, field) for field in fields}


def _check_levels() -> None:
    levels = list(Level.objects.filter(is_active=True).order_by("position"))
    if not levels or levels[0].min_ball != 0:
        raise AppError("invalid_levels", "Birinchi bosqich 0 balldan boshlanishi kerak", 422)
    for lower, upper in zip(levels, levels[1:], strict=False):
        if upper.min_ball <= lower.min_ball:
            raise AppError(
                "invalid_levels", f"{upper.name} chegarasi {lower.name} dan katta bo'lsin", 422
            )


def _check_rate(rate_bps: int) -> None:
    maximum = get_setting("max_rate_bps")
    if not 0 <= rate_bps <= maximum:
        raise AppError("rate_out_of_range", f"Foiz 0 dan {maximum / 100:g}% gacha bo'lsin", 422)


@transaction.atomic
def save_level(*, actor, level_id: UUID | None, changes: dict) -> Level:
    levels = {level.pk: level for level in Level.objects.select_for_update().order_by("position")}
    rate_bps = changes.pop("rate_bps", None)
    if level_id is None:
        if rate_bps is None:
            raise AppError("rate_missing", "Bosqich foizini kiriting", 422)
        # Qulfdan keyin o'qiladi: kutib turganimizda boshqa admin bosqich qo'shgan bo'lishi mumkin
        position = (Level.objects.aggregate(last=Max("position"))["last"] or 0) + 1
        level, before = Level(position=position), None
    else:
        level = levels.get(level_id)
        if level is None:
            raise AppError("not_found", "Topilmadi", 404)
        before = _level_snapshot(level)
        if changes.get("is_active") is False and level.ustas.exists():
            raise AppError("level_in_use", "Bu bosqichda ustalar bor, uni o'chirib bo'lmaydi")
    for field, value in changes.items():
        setattr(level, field, value)
    level.save()
    _check_levels()
    if rate_bps is not None:
        _set_rate(level.pk, None, rate_bps)
    after = _level_snapshot(level) | ({} if rate_bps is None else {"rate_bps": rate_bps})
    action = "level.updated" if before else "level.created"
    record(actor=actor, action=action, obj=level, before=before, after=after)
    return level


@transaction.atomic
def save_levels(*, actor, rows: list[dict]) -> dict[UUID, Level]:
    """Jadval bitta tugma bilan: chegaralar hammasi yozilgach tekshiriladi.

    Ro'yxatda yo'q mahsulot turining alohida foizi o'chadi, unga asosiy foiz ishlaydi.
    """
    levels = {level.pk: level for level in Level.objects.select_for_update().order_by("position")}
    rates = []
    for row in rows:
        level = levels.get(row["id"])
        if level is None:
            raise AppError("not_found", "Topilmadi", 404)
        if level.min_ball != row["min_ball"]:
            before = {"min_ball": level.min_ball}
            level.min_ball = row["min_ball"]
            level.save(update_fields=["min_ball", "updated_at"])
            after = {"min_ball": level.min_ball}
            record(actor=actor, action="level.updated", obj=level, before=before, after=after)
        own = {rate["category_id"]: rate["rate_bps"] for rate in row["category_rates"]}
        current = CashbackRate.objects.filter(level=level, valid_to=None).exclude(category=None)
        for category_id in current.values_list("category_id", flat=True):
            own.setdefault(category_id, None)
        for category_id, rate_bps in ({None: row["rate_bps"]} | own).items():
            rates.append({"level_id": level.pk, "category_id": category_id, "rate_bps": rate_bps})
    _check_levels()
    update_rates(actor=actor, changes=rates)
    return levels


def _set_rate(level_id: UUID, category_id: UUID | None, rate_bps: int | None) -> None:
    """Eski foiz yopiladi, yangisi yangi qator bo'ladi: tarix saqlanadi."""
    now = timezone.now()
    current = CashbackRate.objects.filter(
        level_id=level_id, category_id=category_id, valid_to=None
    ).first()
    if (current.rate_bps if current else None) == rate_bps:
        return
    if rate_bps is None and category_id is None:
        raise AppError("rate_missing", "Asosiy foizni o'chirib bo'lmaydi", 422)
    if rate_bps is not None:
        _check_rate(rate_bps)
    if current:
        current.valid_to = now
        current.save(update_fields=["valid_to"])
    if rate_bps is not None:
        CashbackRate.objects.create(
            level_id=level_id, category_id=category_id, rate_bps=rate_bps, valid_from=now
        )


def current_rates():
    return (
        CashbackRate.objects.filter(valid_to=None, level__is_active=True)
        .select_related("level", "category")
        .order_by("level__position", "category__created_at")
    )


def _rate_map() -> dict[tuple[UUID, UUID | None], int]:
    return {(rate.level_id, rate.category_id): rate.rate_bps for rate in current_rates()}


def _check_rate_targets(changes: list[dict]) -> None:
    category_model = CashbackRate._meta.get_field("category").related_model
    levels = set(Level.objects.values_list("pk", flat=True))
    categories = set(category_model.objects.values_list("pk", flat=True)) | {None}
    for change in changes:
        if change["level_id"] not in levels or change["category_id"] not in categories:
            raise AppError("not_found", "Bosqich yoki mahsulot turi topilmadi", 404)


@transaction.atomic
def update_rates(*, actor, changes: list[dict]):
    _check_rate_targets(changes)
    # Qulf: parallel saqlashlar navbat bilan o'tadi
    levels = {level.pk: level for level in Level.objects.select_for_update().order_by("position")}
    before = _rate_map()
    for change in changes:
        key = (change["level_id"], change["category_id"])
        old = before.get(key)
        _set_rate(*key, change["rate_bps"])
        if old != change["rate_bps"]:
            record(
                actor=actor,
                action="rate.updated",
                obj=levels[change["level_id"]],
                before={"category_id": key[1] and str(key[1]), "rate_bps": old},
                after={"category_id": key[1] and str(key[1]), "rate_bps": change["rate_bps"]},
            )
    return current_rates()


def preview_rates(changes: list[dict]) -> list[dict]:
    """O'zgarish kimga tegadi va oxirgi 30 kunlik savdoda qancha farq berardi."""
    _check_rate_targets(changes)
    current = _rate_map()
    updated = current | {(c["level_id"], c["category_id"]): c["rate_bps"] for c in changes}
    since = timezone.now() - timedelta(days=30)
    maximum = get_setting("max_rate_bps")
    result = []
    for change in changes:
        level_id, category_id, new = change["level_id"], change["category_id"], change["rate_bps"]
        if new is not None:
            _check_rate(new)
        elif category_id is None:
            raise AppError("rate_missing", "Asosiy foizni o'chirib bo'lmaydi", 422)
        base = updated[(level_id, None)] if (level_id, None) in updated else 0
        old = current.get((level_id, category_id), current.get((level_id, None), 0))
        lines = AccrualLine.objects.filter(
            accrual__level_id=level_id, created_at__gte=since
        ).exclude(rate_source=AccrualLine.RateSource.PERSONAL)
        if category_id:
            lines = lines.filter(order_item__category_id=category_id)
        else:
            # Alohida foizi bor turlarga asosiy foiz tegmaydi
            own = [c for (lv, c), rate in updated.items() if lv == level_id and c and rate]
            lines = lines.exclude(order_item__category_id__in=own)
        sales = lines.aggregate(total=Sum("base_amount"))["total"] or 0
        effective = min(base if new is None else new, maximum)
        result.append(
            {
                "level_id": level_id,
                "category_id": category_id,
                "old_rate_bps": old,
                "new_rate_bps": effective,
                "usta_count": Level.objects.get(pk=level_id)
                .ustas.filter(personal_rate_bps=None)
                .count(),
                "sales_30_days": sales,
                "coin_difference_30_days": rules.coins_for(sales, effective)
                - rules.coins_for(sales, old),
            }
        )
    return result
