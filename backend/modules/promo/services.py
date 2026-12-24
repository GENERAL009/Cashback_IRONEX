from datetime import timedelta
from uuid import UUID

from django.db import transaction
from django.db.models import Max, Q
from django.utils import timezone

from modules.audit.services import record
from modules.core import ratelimit
from modules.core.errors import AppError
from modules.core.services import get_setting
from modules.loyalty import services as loyalty
from modules.loyalty.models import CoinEntry
from modules.rewards import services as rewards

from . import rules
from .models import (
    Promocode,
    PromoRedemption,
    RouletteCampaign,
    RouletteSegment,
    SpinGrant,
    SpinResult,
)

Prize = RouletteSegment.PrizeType
DEFAULT_SPIN_TTL_DAYS = 30


def _not_found() -> AppError:
    return AppError("not_found", "Topilmadi", 404)


# --- Promokod -----------------------------------------------------------------------------


def count_attempt(usta_id: UUID) -> None:
    ratelimit.hit(f"promo:{usta_id}", 5, 60)


@transaction.atomic
def redeem(*, usta_id: UUID, code: str) -> PromoRedemption:
    """Oxirgi foydalanish uchun ikki usta kelsa, qator qulflangani uchun bittasi oladi."""
    loyalty.lock_wallet(usta_id)
    now = timezone.now()
    promocode = Promocode.objects.select_for_update().filter(code=code.strip().upper()).first()
    if (
        promocode is None
        or not promocode.is_active
        or not promocode.valid_from <= now < promocode.valid_to
    ):
        raise AppError("promo_invalid", "Kod yaroqsiz yoki muddati o'tgan")
    if promocode.audience == Promocode.Audience.NEW:
        usta_model = PromoRedemption._meta.get_field("usta").related_model
        since = now - timedelta(days=get_setting("new_usta_days"))
        if not usta_model.objects.filter(pk=usta_id, created_at__gte=since).exists():
            raise AppError("promo_new_only", "Bu kod faqat yangi ustalar uchun")
    used = promocode.redemptions.filter(usta_id=usta_id).count()
    if promocode.used_count >= promocode.max_total or used >= promocode.max_per_usta:
        raise AppError("promo_limit_reached", "Bu promokod ishlatib bo'lingan")
    if promocode.type == Promocode.Type.RATE_BOOST and _active_boost(usta_id):
        raise AppError("boost_already_active", "Sizda faol foiz oshiruvchi promokod bor")

    redemption = PromoRedemption.objects.create(
        promocode=promocode, usta_id=usta_id, sequence=used + 1
    )
    promocode.used_count += 1
    promocode.save(update_fields=["used_count", "updated_at"])

    if promocode.type == Promocode.Type.COIN:
        loyalty.post_coins(
            usta_id=usta_id,
            amount=promocode.value,
            kind=CoinEntry.Kind.PROMO,
            idempotency_key=f"promo:{redemption.pk}",
            ref_type="promo_redemption",
            ref_id=redemption.pk,
            comment=promocode.code,
        )
    elif promocode.type == Promocode.Type.SPIN:
        grant_spins(usta_id, promocode.value, SpinGrant.Reason.PROMO)
    return redemption


def _active_boost(usta_id: UUID) -> PromoRedemption | None:
    return (
        PromoRedemption.objects.select_related("promocode")
        .filter(usta_id=usta_id, promocode__type=Promocode.Type.RATE_BOOST, applied_accrual=None)
        .order_by("created_at")
        .first()
    )


def active_boost_bps(usta_id: UUID) -> int:
    boost = _active_boost(usta_id)
    return boost.promocode.value if boost else 0


class RateBoostProvider:
    """loyalty cashback yaratganda chaqiradi. Hamyon qulfi ostida, poyga bo'lmaydi."""

    def current(self, usta_id: UUID) -> tuple[int, UUID | None]:
        boost = _active_boost(usta_id)
        return (boost.promocode.value, boost.pk) if boost else (0, None)

    def apply(self, redemption_id: UUID, accrual_id: UUID) -> None:
        PromoRedemption.objects.filter(pk=redemption_id).update(applied_accrual=accrual_id)


rate_boost_provider = RateBoostProvider()


@transaction.atomic
def save_promocode(*, actor, promocode_id: UUID | None, changes: dict) -> Promocode:
    fields = ("code", "type", "value", "max_total", "max_per_usta", "audience", "is_active")
    if promocode_id is None:
        promocode, before = Promocode(), None
        if Promocode.objects.filter(code=changes["code"]).exists():
            raise AppError("promo_exists", "Bunday kod bor")
    else:
        promocode = Promocode.objects.select_for_update().filter(pk=promocode_id).first()
        if promocode is None:
            raise _not_found()
        before = {field: getattr(promocode, field) for field in fields}
        if promocode.used_count and "value" in changes and changes["value"] != promocode.value:
            raise AppError("promo_in_use", "Ishlatilgan promokodning qiymati o'zgarmaydi")
    for field, value in changes.items():
        setattr(promocode, field, value)
    if promocode.valid_to <= promocode.valid_from:
        raise AppError("invalid_dates", "Tugash sanasi boshlanishidan keyin bo'lsin", 422)
    if promocode.max_total < promocode.used_count:
        raise AppError("limit_below_used", f"Kod {promocode.used_count} marta ishlatilgan", 422)
    if promocode.type == Promocode.Type.RATE_BOOST:
        maximum = get_setting("max_rate_bps")
        if promocode.value > maximum:
            raise AppError("rate_out_of_range", f"Foiz {maximum / 100:g}% dan oshmasin", 422)
    if promocode.type == Promocode.Type.SPIN and promocode.value > 100:
        raise AppError("too_many_spins", "Bitta kodga 100 tadan ko'p spin berilmaydi", 422)
    promocode.save()
    after = {field: getattr(promocode, field) for field in fields}
    action = "promocode.updated" if before else "promocode.created"
    record(actor=actor, action=action, obj=promocode, before=before, after=after)
    return promocode


# --- Ruletka: usta ------------------------------------------------------------------------


def active_campaign() -> RouletteCampaign | None:
    return RouletteCampaign.objects.filter(is_active=True).first()


def grant_spins(
    usta_id: UUID, count: int, reason: SpinGrant.Reason, ttl_days: int | None = None
) -> None:
    if ttl_days is None:
        campaign = active_campaign()
        ttl_days = campaign.spin_ttl_days if campaign else DEFAULT_SPIN_TTL_DAYS
    expires_at = timezone.now() + timedelta(days=ttl_days)
    SpinGrant.objects.bulk_create(
        SpinGrant(usta_id=usta_id, reason=reason, expires_at=expires_at) for _ in range(count)
    )


def grant_new_usta_spins(usta_id: UUID) -> None:
    """Ruletka o'chiq bo'lsa, spin ham berilmaydi."""
    campaign = active_campaign()
    if campaign:
        reason = SpinGrant.Reason.NEW_USTA
        grant_spins(usta_id, campaign.new_usta_spins, reason, campaign.spin_ttl_days)


def available_spins(usta_id: UUID):
    return SpinGrant.objects.filter(
        usta_id=usta_id, used_at=None, expires_at__gt=timezone.now()
    ).order_by("expires_at", "created_at")


def playable_segments(campaign: RouletteCampaign) -> list[RouletteSegment]:
    """Hozir tushishi mumkin bo'lganlar: soni tugagan yoki omborda yo'q sovrin chiqariladi."""
    segments = campaign.segments.select_related("gift__image").filter(weight__gt=0)
    return [
        segment
        for segment in segments
        if (segment.remaining is None or segment.remaining > 0)
        and (segment.prize_type != Prize.GIFT or segment.gift.available > 0)
    ]


@transaction.atomic
def spin(*, usta_id: UUID, key: str) -> SpinResult:
    """Natijani server tanlaydi. Spin sarfi, natija va sovrin birga yoziladi (docs 3.5).

    Qulflar tartibi: hamyon, sovg'alar, sektorlar.
    """
    loyalty.lock_wallet(usta_id)
    campaign = active_campaign()
    if campaign is None:
        raise AppError("roulette_disabled", "Ruletka hozir ishlamayapti")
    grant = available_spins(usta_id).first()
    if grant is None:
        raise AppError("no_spins", "Spin qolmagan")

    gift_ids = campaign.segments.filter(prize_type=Prize.GIFT).values_list("gift_id", flat=True)
    in_stock = rewards.lock_available(list(gift_ids))
    limited = campaign.segments.select_for_update().filter(remaining__isnull=False)
    list(limited.order_by("pk"))
    segments = [
        segment
        for segment in playable_segments(campaign)
        if segment.prize_type != Prize.GIFT or segment.gift_id in in_stock
    ]
    segment = segments[rules.pick([segment.weight for segment in segments])]

    grant.used_at = timezone.now()
    grant.save(update_fields=["used_at"])
    result = SpinResult.objects.create(
        grant=grant, segment=segment, idempotency_key=f"{usta_id}:{key}"
    )
    if segment.remaining is not None:
        segment.remaining -= 1
        segment.save(update_fields=["remaining", "updated_at"])

    if segment.prize_type == Prize.COIN:
        loyalty.post_coins(
            usta_id=usta_id,
            amount=segment.value,
            kind=CoinEntry.Kind.ROULETTE,
            idempotency_key=f"spin:{result.pk}",
            ref_type="spin_result",
            ref_id=result.pk,
        )
    elif segment.prize_type == Prize.SPIN:
        grant_spins(usta_id, segment.value, SpinGrant.Reason.ROULETTE, campaign.spin_ttl_days)
    else:
        rewards.grant_roulette_gift(usta_id=usta_id, gift_id=segment.gift_id, source_id=result.pk)
    return result


# --- Ruletka: sozlash ---------------------------------------------------------------------


def campaign_cost(campaign: RouletteCampaign) -> int:
    segments = campaign.segments.all()
    return rules.expected_cost([(s.prize_type, s.value, s.weight) for s in segments])


def _check_segments(segments: list[dict]) -> None:
    if sum(segment["weight"] for segment in segments) != rules.FULL_WEIGHT:
        raise AppError("invalid_weights", "Ehtimollar yig'indisi 100% bo'lishi kerak", 422)
    # Coin sektori: spin yoki sovg'a cheksiz bo'lsa ham, g'ildirak biror sovrinda to'xtashi shart
    if not any(
        s["remaining"] is None and s["weight"] > 0 and s["prize_type"] == Prize.COIN
        for s in segments
    ):
        raise AppError("no_unlimited_segment", "Kamida bitta cheksiz coin sektori bo'lsin", 422)
    if sum(s["value"] * s["weight"] for s in segments if s["prize_type"] == Prize.SPIN) >= (
        rules.FULL_WEIGHT // 2
    ):
        raise AppError("too_many_spins", "Qo'shimcha spin ehtimoli juda katta", 422)
    for segment in segments:
        is_gift = segment["prize_type"] == Prize.GIFT
        if is_gift != bool(segment["gift_id"]):
            raise AppError("invalid_segment", "Sovg'a faqat sovg'a sektorida tanlanadi", 422)
        if not is_gift and segment["value"] <= 0:
            raise AppError("invalid_segment", "Sektor qiymatini kiriting", 422)
    gift_ids = {segment["gift_id"] for segment in segments if segment["gift_id"]}
    gift_model = RouletteSegment._meta.get_field("gift").related_model
    if gift_model.objects.filter(pk__in=gift_ids).count() != len(gift_ids):
        raise AppError("gift_not_found", "Sovg'a topilmadi", 404)


@transaction.atomic
def create_campaign(
    *, actor, name: str, new_usta_spins: int, spin_ttl_days: int, segments: list[dict]
) -> RouletteCampaign:
    """Har o'zgarish yangi versiya: eski natijalar qaysi sozlamada bo'lgani saqlanib qoladi."""
    _check_segments(segments)
    list(RouletteCampaign.objects.select_for_update())
    version = (RouletteCampaign.objects.aggregate(last=Max("version"))["last"] or 0) + 1
    campaign = RouletteCampaign.objects.create(
        name=name, version=version, new_usta_spins=new_usta_spins, spin_ttl_days=spin_ttl_days
    )
    RouletteSegment.objects.bulk_create(
        RouletteSegment(campaign=campaign, position=position, **segment)
        for position, segment in enumerate(segments, start=1)
    )
    after = {"version": version, "segments": [s | {"gift_id": str(s["gift_id"])} for s in segments]}
    record(actor=actor, action="roulette.created", obj=campaign, after=after)
    return campaign


@transaction.atomic
def set_campaign_active(*, actor, campaign_id: UUID, active: bool) -> RouletteCampaign:
    campaigns = {c.pk: c for c in RouletteCampaign.objects.select_for_update()}
    campaign = campaigns.get(campaign_id)
    if campaign is None:
        raise _not_found()
    if active:
        RouletteCampaign.objects.filter(~Q(pk=campaign_id), is_active=True).update(is_active=False)
    campaign.is_active = active
    campaign.save(update_fields=["is_active", "updated_at"])
    action = "roulette.activated" if active else "roulette.deactivated"
    record(actor=actor, action=action, obj=campaign, after={"version": campaign.version})
    return campaign
