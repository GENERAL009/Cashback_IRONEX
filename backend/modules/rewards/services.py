import secrets
import uuid
from datetime import timedelta
from uuid import UUID

from django.db import transaction
from django.db.models import ProtectedError
from django.utils import timezone

from modules.audit.services import record
from modules.core import crypto, ratelimit
from modules.core.errors import AppError
from modules.core.services import get_setting
from modules.loyalty import services as loyalty
from modules.loyalty.models import CoinEntry, Level
from modules.notifications.services import publish

from .models import Gift, GiftClaim, LevelGift

Status = GiftClaim.Status
Source = GiftClaim.Source
OUT_OF_STOCK = ("out_of_stock", "Sovg'a tugadi")


def _not_found() -> AppError:
    return AppError("not_found", "Topilmadi", 404)


def _check_image(image_id: UUID | None) -> None:
    image_model = Gift._meta.get_field("image").related_model
    if image_id and not image_model.objects.filter(pk=image_id).exists():
        raise AppError("image_not_found", "Rasm topilmadi", 404)


# --- Ombor --------------------------------------------------------------------------------


def _reserve(claim: GiftClaim) -> None:
    if claim.is_reserved:
        return
    gift = Gift.objects.select_for_update().get(pk=claim.actual_gift.pk)
    if gift.available <= 0:
        raise AppError(*OUT_OF_STOCK)
    gift.reserved += 1
    gift.save(update_fields=["reserved", "updated_at"])
    claim.is_reserved = True


def _release(claim: GiftClaim) -> None:
    if not claim.is_reserved:
        return
    gift = Gift.objects.select_for_update().get(pk=claim.actual_gift.pk)
    gift.reserved -= 1
    gift.save(update_fields=["reserved", "updated_at"])
    claim.is_reserved = False


# --- Usta ---------------------------------------------------------------------------------


@transaction.atomic
def buy_gift(*, usta_id: UUID, gift_id: UUID) -> GiftClaim:
    """Coin shu zahoti yechiladi va ombordan 1 dona band bo'ladi (docs 3.9)."""
    loyalty.lock_wallet(usta_id)
    gift = Gift.objects.select_for_update().filter(pk=gift_id, is_active=True).first()
    if gift is None or gift.coin_price is None:
        raise _not_found()
    claim = GiftClaim(
        id=uuid.uuid7(),
        usta_id=usta_id,
        gift=gift,
        source=Source.SHOP,
        status=Status.REQUESTED,
        coin_spent=gift.coin_price,
        requested_at=timezone.now(),
    )
    _reserve(claim)
    loyalty.post_coins(
        usta_id=usta_id,
        amount=-gift.coin_price,
        kind=CoinEntry.Kind.GIFT_PURCHASE,
        idempotency_key=f"claim:{claim.pk}:buy",
        ref_type="gift_claim",
        ref_id=claim.pk,
        comment=gift.name,
    )
    claim.save(force_insert=True)
    publish("gift.requested", claim_id=str(claim.pk))
    return claim


@transaction.atomic
def request_gift(*, usta_id: UUID, claim_id: UUID) -> GiftClaim:
    """Bosqich yoki ruletka sovg'asi. Ombor tugagan bo'lsa ham so'rov navbatda turadi."""
    loyalty.ensure_not_negative(usta_id)
    claim = (
        GiftClaim.objects.select_for_update(of=("self",))
        .filter(pk=claim_id, usta_id=usta_id)
        .first()
    )
    if claim is None:
        raise _not_found()
    if claim.status != Status.UNLOCKED:
        raise AppError("invalid_status", "Bu sovg'a allaqachon so'ralgan")
    claim.status = Status.REQUESTED
    claim.requested_at = timezone.now()
    claim.reason = ""
    claim.save()
    publish("gift.requested", claim_id=str(claim.pk))
    return claim


def pickup_code(claim: GiftClaim) -> str | None:
    if claim.status != Status.READY:
        return None
    return crypto.decrypt(claim.pickup_code)


# --- Ochilishi: bosqich va ruletka --------------------------------------------------------


class LevelGiftUnlocker:
    """loyalty bosqich o'zgarganda, o'z tranzaksiyasi ichida chaqiradi."""

    def unlock(self, usta_id: UUID, level_ids: list[UUID]) -> None:
        # Tartib muhim: yangi so'rov sovg'a qatorini ham qulflaydi (revoke dagi izohga qarang)
        for level_gift in LevelGift.objects.filter(level_id__in=level_ids).order_by("gift_id"):
            claim, created = GiftClaim.objects.get_or_create(
                usta_id=usta_id,
                gift_id=level_gift.gift_id,
                source=Source.LEVEL,
                source_id=level_gift.level_id,
                defaults={"status": Status.UNLOCKED},
            )
            # Bosqich tushganda bekor bo'lgani qaytadan ochiladi, topshirilgani esa yo'q
            if not created and claim.status == Status.CANCELLED:
                claim.status = Status.UNLOCKED
                claim.reason = ""
                claim.save()

    def revoke(self, usta_id: UUID, level_ids: list[UUID]) -> None:
        claims = list(
            GiftClaim.objects.select_for_update(of=("self",))
            .select_related("gift", "substitute")
            .filter(
                usta_id=usta_id,
                source=Source.LEVEL,
                source_id__in=level_ids,
                status__in=[Status.UNLOCKED, Status.REQUESTED, Status.APPROVED, Status.READY],
            )
        )
        # Sovg'alar doim bir xil tartibda qulflanadi: aks holda bosqichdan bir vaqtda tushgan ikki
        # usta bir-birini kutib qoladi (deadlock)
        lock_available([claim.actual_gift.pk for claim in claims if claim.is_reserved])
        for claim in claims:
            _release(claim)
            _reset(claim, Status.CANCELLED, "Ball kamayib, bosqich o'zgardi")
            claim.save()


level_gift_unlocker = LevelGiftUnlocker()


def lock_available(gift_ids: list[UUID]) -> set[UUID]:
    """Omborda bor sovg'alar. Hammasining qatori bir xil tartibda qulflanadi."""
    gifts = Gift.objects.select_for_update().filter(pk__in=gift_ids).order_by("pk")
    return {gift.pk for gift in gifts if gift.available > 0}


@transaction.atomic
def grant_roulette_gift(*, usta_id: UUID, gift_id: UUID, source_id: UUID) -> GiftClaim:
    """Yutuq darhol band qilinadi, boshqa usta uni do'kondan olib qo'ymasin."""
    claim = GiftClaim(
        usta_id=usta_id,
        gift_id=gift_id,
        source=Source.ROULETTE,
        source_id=source_id,
        status=Status.UNLOCKED,
    )
    _reserve(claim)
    claim.save()
    return claim


# --- Xodim --------------------------------------------------------------------------------


def _lock_claim(claim_id: UUID, *allowed: Status) -> GiftClaim:
    """Qulflar tartibi: avval hamyon, keyin so'rov, keyin sovg'a."""
    usta_id = GiftClaim.objects.filter(pk=claim_id).values_list("usta_id", flat=True).first()
    if usta_id is None:
        raise _not_found()
    loyalty.lock_wallet(usta_id)
    claim = (
        GiftClaim.objects.select_for_update(of=("self",))
        .select_related("gift", "substitute")
        .get(pk=claim_id)
    )
    if claim.status not in allowed:
        raise AppError("invalid_status", "So'rov holati bu amalga mos emas")
    return claim


def _reset(claim: GiftClaim, status: Status, reason: str) -> None:
    claim.status = status
    claim.reason = reason
    claim.pickup_code = ""
    claim.ready_at = None
    claim.substitute = None


def _record(actor, action: str, claim: GiftClaim, before: str, **extra) -> None:
    record(
        actor=actor,
        action=action,
        obj=claim,
        before={"status": before},
        after={"status": claim.status, "gift": claim.actual_gift.name} | extra,
    )


@transaction.atomic
def approve_claim(*, actor, claim_id: UUID, substitute_gift_id: UUID | None = None) -> GiftClaim:
    claim = _lock_claim(claim_id, Status.REQUESTED)
    if substitute_gift_id:
        if claim.source != Source.LEVEL:
            raise AppError("substitute_not_allowed", "Muqobil faqat bosqich sovg'asi uchun")
        substitute = Gift.objects.filter(pk=substitute_gift_id).first()
        if substitute is None:
            raise _not_found()
        claim.substitute = substitute
    _reserve(claim)
    claim.status = Status.APPROVED
    claim.handled_by = actor
    claim.save()
    _record(actor, "gift.approved", claim, Status.REQUESTED)
    publish("gift.approved", claim_id=str(claim.pk))
    return claim


def _return_claim(*, actor, claim: GiftClaim, final: Status, reason: str, event: str) -> GiftClaim:
    """Do'kon: coin va dona qaytadi. Bepul sovg'a: yana ochilgan holatga o'tadi (docs 3.9)."""
    before = claim.status
    gift_name = claim.actual_gift.name
    if claim.source == Source.SHOP:
        loyalty.post_coins(
            usta_id=claim.usta_id,
            amount=claim.coin_spent,
            kind=CoinEntry.Kind.GIFT_REFUND,
            idempotency_key=f"claim:{claim.pk}:refund",
            ref_type="gift_claim",
            ref_id=claim.pk,
            comment=reason,
            created_by=actor,
        )
        _release(claim)
        _reset(claim, final, reason)
    else:
        # Ruletka yutug'i ustaga band bo'lib qolaveradi
        if claim.source == Source.LEVEL:
            _release(claim)
        _reset(claim, Status.UNLOCKED, reason)
    claim.handled_by = actor
    claim.save()
    _record(actor, event, claim, before, reason=reason)
    publish(event, claim_id=str(claim.pk), gift=gift_name, reason=reason)
    return claim


@transaction.atomic
def reject_claim(*, actor, claim_id: UUID, reason: str) -> GiftClaim:
    claim = _lock_claim(claim_id, Status.REQUESTED)
    return _return_claim(
        actor=actor, claim=claim, final=Status.REJECTED, reason=reason, event="gift.rejected"
    )


@transaction.atomic
def cancel_claim(*, actor, claim_id: UUID, reason: str) -> GiftClaim:
    claim = _lock_claim(claim_id, Status.APPROVED, Status.READY)
    return _return_claim(
        actor=actor, claim=claim, final=Status.CANCELLED, reason=reason, event="gift.cancelled"
    )


@transaction.atomic
def mark_ready(*, actor, claim_id: UUID) -> GiftClaim:
    claim = _lock_claim(claim_id, Status.APPROVED)
    claim.status = Status.READY
    claim.ready_at = timezone.now()
    claim.pickup_code = crypto.encrypt(f"{secrets.randbelow(1_000_000):06d}")
    claim.handled_by = actor
    claim.save()
    _record(actor, "gift.ready", claim, Status.APPROVED)
    publish("gift.ready", claim_id=str(claim.pk))
    return claim


def deliver_claim(*, actor, claim_id: UUID, code: str, photo_id: UUID | None = None) -> GiftClaim:
    # Tranzaksiyadan tashqarida: noto'g'ri kod ham sanaladi
    ratelimit.hit(f"pickup:{claim_id}", 5, 600)
    with transaction.atomic():
        claim = _lock_claim(claim_id, Status.READY)
        expected = pickup_code(claim)
        if not expected or not secrets.compare_digest(expected, code):
            raise AppError("invalid_pickup_code", "Topshirish kodi noto'g'ri", 422)
        _check_image(photo_id)
        gift = Gift.objects.select_for_update().get(pk=claim.actual_gift.pk)
        gift.stock -= 1
        gift.reserved -= 1
        gift.save(update_fields=["stock", "reserved", "updated_at"])
        claim.is_reserved = False
        claim.status = Status.DELIVERED
        claim.delivered_at = timezone.now()
        claim.delivery_photo_id = photo_id
        claim.pickup_code = ""
        claim.handled_by = actor
        claim.save()
        _record(actor, "gift.delivered", claim, Status.READY)
        publish("gift.delivered", claim_id=str(claim.pk))
    return claim


def overdue_claims():
    """Tayyor bo'lib, uzoq olib ketilmagan sovg'alar. O'zi bekor bo'lmaydi (docs 3.9)."""
    since = timezone.now() - timedelta(days=get_setting("gift_pickup_reminder_days"))
    return GiftClaim.objects.filter(status=Status.READY, ready_at__lt=since)


# --- Sozlamalar ---------------------------------------------------------------------------


@transaction.atomic
def save_gift(*, actor, gift_id: UUID | None, changes: dict) -> Gift:
    fields = ("name", "coin_price", "stock", "is_active")
    if gift_id is None:
        gift, before = Gift(), None
    else:
        gift = Gift.objects.select_for_update().filter(pk=gift_id).first()
        if gift is None:
            raise _not_found()
        before = {field: getattr(gift, field) for field in fields}
    _check_image(changes.get("image_id"))
    for field, value in changes.items():
        setattr(gift, field, value)
    if gift.stock < gift.reserved:
        raise AppError("stock_below_reserved", f"{gift.reserved} dona ustalarga band qilingan", 422)
    gift.save()
    after = {field: getattr(gift, field) for field in fields}
    action = "gift.updated" if before else "gift.created"
    record(actor=actor, action=action, obj=gift, before=before, after=after)
    return gift


@transaction.atomic
def delete_gift(*, actor, gift_id: UUID) -> None:
    gift = Gift.objects.select_for_update().filter(pk=gift_id).first()
    if gift is None:
        raise _not_found()
    before = {"name": gift.name, "coin_price": gift.coin_price, "stock": gift.stock}
    record(actor=actor, action="gift.deleted", obj=gift, before=before)
    try:
        gift.delete()
    except ProtectedError:  # so'rov, bosqich yoki ruletka sektori bor
        raise AppError(
            "gift_in_use", "Sovg'a ishlatilgan. O'chirish o'rniga uni nofaol qiling"
        ) from None


@transaction.atomic
def save_level(*, actor, level_id: UUID | None, changes: dict) -> Level:
    """Bosqich va uning sovg'alari. Yangi sovg'a faqat keyin yetgan ustalarga ochiladi."""
    gift_ids = changes.pop("gift_ids", None)
    level = loyalty.save_level(actor=actor, level_id=level_id, changes=changes)
    if gift_ids is not None:
        _set_level_gifts(actor, level, gift_ids)
    return level


@transaction.atomic
def save_levels(*, actor, rows: list[dict]) -> None:
    """Butun jadval: chegara, foizlar va sovg'alar birga saqlanadi yoki hech biri saqlanmaydi."""
    levels = loyalty.save_levels(actor=actor, rows=rows)
    for row in rows:
        _set_level_gifts(actor, levels[row["id"]], row["gift_ids"])


def _set_level_gifts(actor, level: Level, gift_ids: list[UUID]) -> None:
    wanted = set(gift_ids)
    if Gift.objects.filter(pk__in=wanted).count() != len(wanted):
        raise AppError("gift_not_found", "Sovg'a topilmadi", 404)
    current = set(level.gifts.values_list("gift_id", flat=True))
    level.gifts.filter(gift_id__in=current - wanted).delete()
    LevelGift.objects.bulk_create(LevelGift(level=level, gift_id=pk) for pk in wanted - current)
    if wanted != current:
        record(
            actor=actor,
            action="level.gifts_updated",
            obj=level,
            before={"gift_ids": sorted(map(str, current))},
            after={"gift_ids": sorted(map(str, wanted))},
        )
