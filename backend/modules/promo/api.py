from datetime import datetime
from typing import Annotated
from uuid import UUID

from django.db.models import Count
from django.shortcuts import get_object_or_404
from ninja import Router, Schema
from ninja.pagination import paginate
from pydantic import Field, StringConstraints

from modules.core.idempotency import run_once
from modules.core.schemas import IdempotencyKey, Name, file_url
from modules.identity.permissions import admin_only, staff_only, usta_only
from modules.loyalty import services as loyalty

from . import rules, services
from .models import Promocode, RouletteCampaign, RouletteSegment, SpinResult

usta_router = Router(auth=usta_only)
staff_router = Router(auth=staff_only)

# --- Usta: promokod -----------------------------------------------------------------------


class RedeemIn(Schema):
    code: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=32)]


class RedeemOut(Schema):
    type: Promocode.Type
    value: int = Field(description="Coin miqdori, spin soni yoki foiz (bazis punkt)")
    message: str
    coin_balance: int
    spins_available: int


class ActiveBoostOut(Schema):
    rate_boost_bps: int = Field(description="Keyingi zakazga qo'shiladigan foiz, 0: yo'q")


def _redeem_message(promocode: Promocode) -> str:
    if promocode.type == Promocode.Type.COIN:
        return f"Hamyoningizga {promocode.value} coin qo'shildi"
    if promocode.type == Promocode.Type.SPIN:
        return f"{promocode.value} ta spin qo'shildi"
    return f"Keyingi zakazingizga +{promocode.value / 100:g}% qo'shiladi"


@usta_router.post("/promocodes/redeem", response=RedeemOut)
def redeem(request, data: RedeemIn, key: IdempotencyKey):
    """Daqiqada 5 ta urinish."""
    usta_id = request.auth.usta.pk
    services.count_attempt(usta_id)

    def action():
        promocode = services.redeem(usta_id=usta_id, code=data.code).promocode
        return {
            "type": promocode.type,
            "value": promocode.value,
            "message": _redeem_message(promocode),
            "coin_balance": loyalty.lock_wallet(usta_id).balance,
            "spins_available": services.available_spins(usta_id).count(),
        }

    return run_once(
        user_id=request.auth.pk,
        scope="promo",
        key=key,
        payload=data.code,
        schema=RedeemOut,
        action=action,
    )


@usta_router.get("/promocodes/active", response=ActiveBoostOut)
def active_boost(request):
    return {"rate_boost_bps": services.active_boost_bps(request.auth.usta.pk)}


# --- Usta: ruletka ------------------------------------------------------------------------


class SegmentOut(Schema):
    id: UUID
    position: int
    prize_type: RouletteSegment.PrizeType
    value: int
    gift_id: UUID | None
    gift_name: str | None
    image_url: str | None

    @staticmethod
    def resolve_gift_name(segment):
        return segment.gift.name if segment.gift else None

    @staticmethod
    def resolve_image_url(segment):
        return file_url(segment.gift.image) if segment.gift else None


class WheelSegmentOut(SegmentOut):
    probability_bps: int = Field(description="Hozirgi haqiqiy ehtimol: 4500 = 45%")


class WheelOut(Schema):
    is_active: bool
    spins_available: int
    spins_expire_at: datetime | None
    segments: list[WheelSegmentOut]


class SpinOut(Schema):
    result_id: UUID
    segment: SegmentOut
    coin_balance: int
    spins_available: int


class SpinHistoryOut(Schema):
    id: UUID
    segment: SegmentOut
    created_at: datetime


@usta_router.get("/roulette", response=WheelOut)
def wheel(request):
    """Ehtimollar ochiq ko'rsatiladi. Tugagan sovrinlar ro'yxatda bo'lmaydi."""
    spins = services.available_spins(request.auth.usta.pk)
    campaign = services.active_campaign()
    segments = services.playable_segments(campaign) if campaign else []
    total = sum(segment.weight for segment in segments)
    for segment in segments:
        segment.probability_bps = round(segment.weight * rules.FULL_WEIGHT / total)
    first = spins.first()
    return {
        "is_active": campaign is not None,
        "spins_available": spins.count(),
        "spins_expire_at": first.expires_at if first else None,
        "segments": segments,
    }


@usta_router.post("/roulette/spin", response=SpinOut)
def spin(request, key: IdempotencyKey):
    """Natijani server tanlaydi. O'sha kalit bilan qayta so'ralsa, o'sha natija qaytadi."""
    usta_id = request.auth.usta.pk

    def action():
        result = services.spin(usta_id=usta_id, key=key)
        return {
            "result_id": result.pk,
            "segment": result.segment,
            "coin_balance": loyalty.lock_wallet(usta_id).balance,
            "spins_available": services.available_spins(usta_id).count(),
        }

    return run_once(user_id=request.auth.pk, scope="spin", key=key, schema=SpinOut, action=action)


@usta_router.get("/roulette/history", response=list[SpinHistoryOut])
@paginate
def spin_history(request):
    return (
        SpinResult.objects.filter(grant__usta__user=request.auth)
        .select_related("segment__gift__image")
        .order_by("-created_at")
    )


# --- Xodim: promokodlar -------------------------------------------------------------------

Code = Annotated[
    str, StringConstraints(strip_whitespace=True, to_upper=True, pattern=r"^[A-Za-z0-9_-]{8,32}$")
]


class PromocodeIn(Schema):
    code: Code
    type: Promocode.Type
    value: int = Field(gt=0, le=1_000_000_000, description="Coin, bazis punkt yoki spin soni")
    valid_from: datetime
    valid_to: datetime
    max_total: int = Field(gt=0, le=1_000_000)
    max_per_usta: int = Field(1, gt=0, le=1000)
    audience: Promocode.Audience = Promocode.Audience.ALL
    is_active: bool = True


class PromocodePatch(Schema):
    value: int = Field(None, gt=0, le=1_000_000_000)
    valid_from: datetime = None
    valid_to: datetime = None
    max_total: int = Field(None, gt=0, le=1_000_000)
    max_per_usta: int = Field(None, gt=0, le=1000)
    audience: Promocode.Audience = None
    is_active: bool = None


class PromocodeOut(PromocodeIn):
    id: UUID
    code: str
    used_count: int
    created_at: datetime


@staff_router.get("/promocodes", response=list[PromocodeOut])
@paginate
def list_promocodes(
    request,
    search: str | None = None,
    type: Promocode.Type | None = None,
    is_active: bool | None = None,
):
    promocodes = Promocode.objects.order_by("-created_at")
    if search:
        promocodes = promocodes.filter(code__icontains=search)
    if type:
        promocodes = promocodes.filter(type=type)
    return promocodes if is_active is None else promocodes.filter(is_active=is_active)


@staff_router.post("/promocodes", auth=admin_only, response=PromocodeOut)
def create_promocode(request, data: PromocodeIn):
    return services.save_promocode(actor=request.auth, promocode_id=None, changes=data.dict())


@staff_router.patch("/promocodes/{promocode_id}", auth=admin_only, response=PromocodeOut)
def update_promocode(request, promocode_id: UUID, data: PromocodePatch):
    """Kod va turi o'zgarmaydi. Ishlatilgan kodning qiymati ham o'zgarmaydi."""
    changes = data.dict(exclude_unset=True)
    return services.save_promocode(actor=request.auth, promocode_id=promocode_id, changes=changes)


# --- Xodim: ruletka -----------------------------------------------------------------------


class SegmentIn(Schema):
    prize_type: RouletteSegment.PrizeType
    value: int = Field(
        0, ge=0, le=1_000_000_000, description="Coin, spin soni yoki sovg'aning so'mdagi narxi"
    )
    gift_id: UUID | None = None
    weight: int = Field(ge=0, le=rules.FULL_WEIGHT, description="4500 = 45%, jami 10000")
    remaining: int | None = Field(None, ge=0, le=1_000_000, description="Bo'sh: cheksiz")


class CampaignIn(Schema):
    name: Name
    new_usta_spins: int = Field(1, ge=0, le=20)
    spin_ttl_days: int = Field(30, ge=1, le=365)
    segments: list[SegmentIn] = Field(min_length=2, max_length=20)


class StaffSegmentOut(SegmentOut):
    weight: int
    remaining: int | None


class CampaignOut(Schema):
    id: UUID
    name: str
    version: int
    is_active: bool
    new_usta_spins: int
    spin_ttl_days: int
    expected_cost: int = Field(description="1 spinning o'rtacha narxi, so'm")
    spins_count: int
    segments: list[StaffSegmentOut]
    created_at: datetime

    @staticmethod
    def resolve_expected_cost(campaign):
        return services.campaign_cost(campaign)


def _campaigns():
    return (
        RouletteCampaign.objects.annotate(spins_count=Count("segments__spinresult"))
        .prefetch_related("segments__gift__image")
        .order_by("-version")
    )


@staff_router.get("/roulette/campaigns", response=list[CampaignOut])
@paginate
def list_campaigns(request):
    return _campaigns()


@staff_router.post("/roulette/campaigns", auth=admin_only, response=CampaignOut)
def create_campaign(request, data: CampaignIn):
    """Yangi versiya yaratadi, lekin yoqmaydi: avval `expected_cost` ni ko'ring."""
    campaign = services.create_campaign(actor=request.auth, **data.dict())
    return _campaigns().get(pk=campaign.pk)


def _set_active(request, campaign_id: UUID, active: bool):
    services.set_campaign_active(actor=request.auth, campaign_id=campaign_id, active=active)
    return get_object_or_404(_campaigns(), pk=campaign_id)


@staff_router.post(
    "/roulette/campaigns/{campaign_id}/activate", auth=admin_only, response=CampaignOut
)
def activate_campaign(request, campaign_id: UUID):
    """Oldingi faol versiya o'chadi."""
    return _set_active(request, campaign_id, True)


@staff_router.post(
    "/roulette/campaigns/{campaign_id}/deactivate", auth=admin_only, response=CampaignOut
)
def deactivate_campaign(request, campaign_id: UUID):
    """Ruletkani butunlay o'chiradi. Ustalarning spinlari saqlanadi."""
    return _set_active(request, campaign_id, False)
