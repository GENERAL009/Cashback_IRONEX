from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from django.db.models import Case, F, Q, Subquery, Value, When
from django.db.models.functions import Coalesce, Concat
from django.shortcuts import get_object_or_404
from ninja import Router, Schema, Status
from ninja.pagination import paginate
from pydantic import Field, StringConstraints

from modules.core.idempotency import run_once
from modules.core.models import Setting
from modules.core.ordering import sort
from modules.core.schemas import IdempotencyKey, Name, ReasonIn, file_url
from modules.identity.permissions import admin_only, staff_only, usta_only
from modules.loyalty import services as loyalty
from modules.loyalty.api import RateBps, StaffLevelOut

from . import services
from .models import Gift, GiftClaim

usta_router = Router(auth=usta_only)
staff_router = Router(auth=staff_only)

GiftName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Color = Annotated[str, StringConstraints(pattern=r"^(#[0-9a-fA-F]{6})?$")]


class ShopGiftOut(Schema):
    id: UUID
    name: str
    description: str
    image_url: str | None
    coin_price: int | None
    available: int = Field(description="0 bo'lsa: tugadi")

    @staticmethod
    def resolve_image_url(gift):
        return file_url(gift.image)


class ClaimOut(Schema):
    id: UUID
    gift_id: UUID = Field(alias="actual_gift.pk")
    gift_name: str = Field(alias="actual_gift.name")
    image_url: str | None
    source: GiftClaim.Source
    status: GiftClaim.Status
    coin_spent: int
    reason: str
    requested_at: datetime | None
    ready_at: datetime | None
    delivered_at: datetime | None
    created_at: datetime

    @staticmethod
    def resolve_image_url(claim):
        return file_url(claim.actual_gift.image)


class UstaClaimOut(ClaimOut):
    pickup_code: str | None = Field(description="Faqat `ready` holatida")
    qr_payload: str | None = Field(description="QR ichidagi matn: <claim_id>:<kod>")
    pickup_address: str = Field(description="Sozlamadan. Kiritilmagan bo'lsa bo'sh")
    pickup_hours: str

    @staticmethod
    def resolve_pickup_address(claim):
        return claim.pickup_address or ""

    @staticmethod
    def resolve_pickup_hours(claim):
        return claim.pickup_hours or ""

    @staticmethod
    def resolve_pickup_code(claim):
        return services.pickup_code(claim)

    @staticmethod
    def resolve_qr_payload(claim):
        code = services.pickup_code(claim)
        return f"{claim.pk}:{code}" if code else None


class BuyOut(Schema):
    claim: UstaClaimOut
    coin_balance: int


# --- Usta ---------------------------------------------------------------------------------


def _claims():
    return GiftClaim.objects.select_related(
        "gift__image", "substitute__image", "usta__user"
    ).order_by("-created_at")


def _setting(key: str):
    return Subquery(Setting.objects.filter(key=key).values("value"))


def _usta_claims():
    return _claims().annotate(
        pickup_address=_setting("pickup_address"), pickup_hours=_setting("pickup_hours")
    )


@usta_router.get("/gifts", response=list[ShopGiftOut])
@paginate
def shop(request):
    """Coin do'koni. Tugagan tovarlar oxirida, `available: 0` bilan."""
    return (
        Gift.objects.filter(is_active=True, coin_price__isnull=False)
        .select_related("image")
        .alias(is_over=Case(When(stock__lte=F("reserved"), then=1), default=0))
        .order_by("is_over", "coin_price", "name")
    )


@usta_router.post("/gifts/{gift_id}/buy", response=BuyOut)
def buy_gift(request, gift_id: UUID, key: IdempotencyKey):
    """Coin shu zahoti yechiladi. Xatolar: `insufficient_coins`, `out_of_stock`."""
    usta_id = request.auth.usta.pk

    def action():
        claim = services.buy_gift(usta_id=usta_id, gift_id=gift_id)
        return {
            "claim": _usta_claims().get(pk=claim.pk),
            "coin_balance": loyalty.lock_wallet(usta_id).balance,
        }

    return run_once(
        user_id=request.auth.pk,
        scope="gift-buy",
        key=key,
        payload=gift_id,
        schema=BuyOut,
        action=action,
    )


@usta_router.get("/gift-claims", response=list[UstaClaimOut])
@paginate
def usta_claims(request, status: GiftClaim.Status | None = None):
    claims = _usta_claims().filter(usta__user=request.auth)
    return claims.filter(status=status) if status else claims


@usta_router.get("/gift-claims/{claim_id}", response=UstaClaimOut)
def usta_claim(request, claim_id: UUID):
    return get_object_or_404(_usta_claims().filter(usta__user=request.auth), pk=claim_id)


@usta_router.post("/gift-claims/{claim_id}/request", response=UstaClaimOut)
def request_gift(request, claim_id: UUID, key: IdempotencyKey):
    """Ochilgan bosqich yoki ruletka sovg'asini so'rash."""
    usta_id = request.auth.usta.pk

    def action():
        services.request_gift(usta_id=usta_id, claim_id=claim_id)
        return _usta_claims().get(pk=claim_id)

    return run_once(
        user_id=request.auth.pk,
        scope="gift-request",
        key=key,
        payload=claim_id,
        schema=UstaClaimOut,
        action=action,
    )


# --- Xodim: so'rovlar ---------------------------------------------------------------------


class StaffClaimOut(ClaimOut):
    usta_id: UUID
    usta_name: str
    usta_phone: str = Field(alias="usta.user.phone")
    original_gift_name: str = Field(alias="gift.name")
    stock_available: int = Field(alias="actual_gift.available")
    is_reserved: bool
    handled_by: str | None
    delivery_photo_url: str | None

    @staticmethod
    def resolve_usta_name(claim):
        return str(claim.usta)

    @staticmethod
    def resolve_handled_by(claim):
        user = claim.handled_by
        return user.full_name or user.phone if user else None

    @staticmethod
    def resolve_delivery_photo_url(claim):
        return file_url(claim.delivery_photo)


class ApproveClaimIn(Schema):
    substitute_gift_id: UUID | None = None


class DeliverIn(Schema):
    code: Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^\d{6}$")]
    photo_id: UUID | None = Field(None, description="POST /staff/media javobidagi id")


def _staff_claims():
    return _claims().select_related("handled_by", "delivery_photo")


ClaimOrdering = Literal[
    "usta_name",
    "-usta_name",
    "gift_name",
    "-gift_name",
    "coin_spent",
    "-coin_spent",
    "created_at",
    "-created_at",
]


# Operator hali biror ish qilishi kerak bo'lgan so'rovlar
OPEN_CLAIMS = (GiftClaim.Status.REQUESTED, GiftClaim.Status.APPROVED, GiftClaim.Status.READY)


@staff_router.get("/gift-claims", response=list[StaffClaimOut])
@paginate
def list_claims(
    request,
    status: GiftClaim.Status | Literal["open"] | None = None,
    source: GiftClaim.Source | None = None,
    usta_id: UUID | None = None,
    search: str | None = None,
    ordering: ClaimOrdering = "-created_at",
):
    """`search`: usta ismi, telefoni yoki sovg'a nomi.

    `status=open`: hali topshirilmaganlari, ya'ni `requested`, `approved` va `ready` birga.
    """
    claims = _staff_claims().alias(
        usta_full_name=Concat("usta__first_name", Value(" "), "usta__last_name"),
        given_gift=Coalesce("substitute__name", "gift__name"),
    )
    if status == "open":
        claims = claims.filter(status__in=OPEN_CLAIMS)
    elif status:
        claims = claims.filter(status=status)
    if source:
        claims = claims.filter(source=source)
    if usta_id:
        claims = claims.filter(usta_id=usta_id)
    if search:
        claims = claims.filter(
            Q(usta_full_name__icontains=search)
            | Q(usta__user__phone__contains=search)
            | Q(given_gift__icontains=search)
        )
    return sort(claims, ordering, {"usta_name": "usta_full_name", "gift_name": "given_gift"})


@staff_router.get("/gift-claims/{claim_id}", response=StaffClaimOut)
def get_claim(request, claim_id: UUID):
    return get_object_or_404(_staff_claims(), pk=claim_id)


@staff_router.post("/gift-claims/{claim_id}/approve", response=StaffClaimOut)
def approve_claim(request, claim_id: UUID, data: ApproveClaimIn | None = None):
    """Bosqich sovg'asi tugagan bo'lsa, `substitute_gift_id` bilan muqobil beriladi."""
    substitute = data.substitute_gift_id if data else None
    services.approve_claim(actor=request.auth, claim_id=claim_id, substitute_gift_id=substitute)
    return _staff_claims().get(pk=claim_id)


@staff_router.post("/gift-claims/{claim_id}/reject", response=StaffClaimOut)
def reject_claim(request, claim_id: UUID, data: ReasonIn):
    """Do'kon: `rejected`, coin qaytadi. Bosqich va ruletka: yana `unlocked` bo'ladi."""
    services.reject_claim(actor=request.auth, claim_id=claim_id, reason=data.reason)
    return _staff_claims().get(pk=claim_id)


@staff_router.post("/gift-claims/{claim_id}/ready", response=StaffClaimOut)
def ready_claim(request, claim_id: UUID):
    """6 xonali kod yaratiladi va ustaga yuboriladi. Xodimga kod ko'rsatilmaydi."""
    services.mark_ready(actor=request.auth, claim_id=claim_id)
    return _staff_claims().get(pk=claim_id)


@staff_router.post("/gift-claims/{claim_id}/cancel", response=StaffClaimOut)
def cancel_claim(request, claim_id: UUID, data: ReasonIn):
    """Do'kon: `cancelled`, coin qaytadi. Bosqich va ruletka: yana `unlocked` bo'ladi."""
    services.cancel_claim(actor=request.auth, claim_id=claim_id, reason=data.reason)
    return _staff_claims().get(pk=claim_id)


@staff_router.post("/gift-claims/{claim_id}/deliver", response=StaffClaimOut)
def deliver_claim(request, claim_id: UUID, data: DeliverIn):
    """Usta ko'rsatgan kod bilan. 10 daqiqada 5 ta urinish."""
    services.deliver_claim(
        actor=request.auth, claim_id=claim_id, code=data.code, photo_id=data.photo_id
    )
    return _staff_claims().get(pk=claim_id)


# --- Sozlamalar ---------------------------------------------------------------------------


class StaffGiftOut(ShopGiftOut):
    image_id: UUID | None
    stock: int
    reserved: int
    is_active: bool
    created_at: datetime


class GiftIn(Schema):
    name: GiftName
    description: str = Field("", max_length=2000)
    image_id: UUID | None = None
    coin_price: int | None = Field(
        None, gt=0, le=10**12, description="Bo'sh: do'konda sotilmaydi, faqat bosqich yoki ruletka"
    )
    stock: int = Field(0, ge=0, le=1_000_000)
    is_active: bool = True


class GiftPatch(Schema):
    name: GiftName = None
    description: str = Field(None, max_length=2000)
    image_id: UUID | None = None
    coin_price: int | None = Field(None, gt=0, le=10**12)
    stock: int = Field(None, ge=0, le=1_000_000)
    is_active: bool = None


class LevelIn(Schema):
    name: Name
    min_ball: int = Field(ge=0, le=2_000_000_000)
    rate_bps: RateBps
    color: Color = ""
    gift_ids: list[UUID] = []


class CategoryRateIn(Schema):
    category_id: UUID
    rate_bps: RateBps


class LevelRowIn(Schema):
    id: UUID
    min_ball: int = Field(ge=0, le=2_000_000_000)
    rate_bps: RateBps
    gift_ids: list[UUID]
    category_rates: list[CategoryRateIn] = Field(
        description="Ro'yxatda yo'q tur uchun asosiy foiz ishlaydi"
    )


class LevelsIn(Schema):
    levels: list[LevelRowIn] = Field(min_length=1, max_length=50)


class LevelPatch(Schema):
    name: Name = None
    min_ball: int = Field(None, ge=0, le=2_000_000_000)
    rate_bps: RateBps = None
    color: Color = None
    is_active: bool = None
    gift_ids: list[UUID] = None


@staff_router.get("/gifts", response=list[StaffGiftOut])
@paginate
def list_gifts(request, search: str | None = None, is_active: bool | None = None):
    gifts = Gift.objects.select_related("image").order_by("-created_at")
    if search:
        gifts = gifts.filter(name__icontains=search)
    return gifts if is_active is None else gifts.filter(is_active=is_active)


@staff_router.post("/gifts", auth=admin_only, response=StaffGiftOut)
def create_gift(request, data: GiftIn):
    return services.save_gift(actor=request.auth, gift_id=None, changes=data.dict())


@staff_router.patch("/gifts/{gift_id}", auth=admin_only, response=StaffGiftOut)
def update_gift(request, gift_id: UUID, data: GiftPatch):
    changes = data.dict(exclude_unset=True)
    return services.save_gift(actor=request.auth, gift_id=gift_id, changes=changes)


@staff_router.delete("/gifts/{gift_id}", auth=admin_only, response={204: None})
def delete_gift(request, gift_id: UUID):
    """So'rovi, bosqichi yoki ruletka sektori bor sovg'a: 409 `gift_in_use`."""
    services.delete_gift(actor=request.auth, gift_id=gift_id)
    return Status(204, None)


@staff_router.get("/levels", response=list[StaffLevelOut])
def staff_levels(request, include_inactive: bool = False):
    return loyalty.list_levels(include_inactive)


@staff_router.put("/levels", auth=admin_only, response=list[StaffLevelOut])
def update_levels(request, data: LevelsIn):
    """Jadvalni bitta tranzaksiyada saqlaydi. Yuborilmagan bosqich o'zgarmaydi."""
    services.save_levels(actor=request.auth, rows=data.dict()["levels"])
    return loyalty.list_levels()


@staff_router.post("/levels", auth=admin_only, response=StaffLevelOut)
def create_level(request, data: LevelIn):
    """Yangi bosqich oxiriga qo'shiladi, chegarasi oldingisidan katta bo'lishi kerak."""
    level = services.save_level(actor=request.auth, level_id=None, changes=data.dict())
    return loyalty.list_levels(include_inactive=True).get(pk=level.pk)


@staff_router.patch("/levels/{level_id}", auth=admin_only, response=StaffLevelOut)
def update_level(request, level_id: UUID, data: LevelPatch):
    """Chegara ko'tarilsa ham, avval yetgan usta bosqichini yo'qotmaydi."""
    changes = data.dict(exclude_unset=True)
    services.save_level(actor=request.auth, level_id=level_id, changes=changes)
    return loyalty.list_levels(include_inactive=True).get(pk=level_id)
