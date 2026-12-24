from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from django.shortcuts import get_object_or_404
from ninja import Router, Schema
from ninja.pagination import paginate
from pydantic import Field

from modules.core.schemas import ReasonIn, file_url
from modules.identity.permissions import admin_only, staff_only, usta_only

from . import services
from .models import AccrualLine, CashbackAccrual, CoinEntry

public_router = Router()
usta_router = Router(auth=usta_only)
staff_router = Router(auth=staff_only)

RateBps = Annotated[int, Field(ge=0, le=10_000, description="Bazis punkt: 250 = 2,5%")]


class CategoryRateOut(Schema):
    category_id: UUID
    category_code: str = Field(alias="category.code")
    category_name: str = Field(alias="category.name")
    rate_bps: int


class LevelGiftOut(Schema):
    id: UUID = Field(alias="gift.pk")
    name: str = Field(alias="gift.name")
    image_url: str | None

    @staticmethod
    def resolve_image_url(level_gift):
        return file_url(level_gift.gift.image)


class LevelOut(Schema):
    id: UUID
    name: str
    min_ball: int
    rate_bps: int | None
    position: int
    color: str
    is_active: bool
    category_rates: list[CategoryRateOut]
    gifts: list[LevelGiftOut]


class StaffLevelOut(LevelOut):
    usta_count: int


class PublicLevelOut(Schema):
    name: str
    min_ball: int
    rate_bps: int | None
    position: int
    color: str


@public_router.get("/levels", response=list[PublicLevelOut])
def public_levels(request):
    """Ochiq sahifadagi bosqichlar, admin sozlamasidan."""
    return services.list_levels()


@usta_router.get("/levels", response=list[LevelOut])
def usta_levels(request):
    return services.list_levels()


# --- Hamyon va cashback -------------------------------------------------------------------


class CoinEntryOut(Schema):
    id: UUID
    amount: int
    kind: CoinEntry.Kind
    balance_after: int
    comment: str
    ref_type: str
    ref_id: UUID | None
    order_number: str | None = Field(None, description="Cashback va uni qaytarish yozuvida")
    client_name: str | None = None
    created_at: datetime


class CashbackOut(Schema):
    id: UUID
    order_id: UUID
    order_number: str = Field(alias="order.number")
    client_name: str = Field(alias="order.client.full_name")
    level_name: str = Field(alias="level.name")
    coin_amount: int
    ball_amount: int
    status: CashbackAccrual.Status
    release_at: datetime
    released_at: datetime | None
    cancel_reason: str
    created_at: datetime


class CashbackLineOut(Schema):
    order_item_id: UUID
    title: str = Field(alias="order_item.title")
    category_name: str = Field(alias="order_item.category.name")
    base_amount: int
    rate_bps: int
    promo_bps: int
    rate_source: AccrualLine.RateSource
    coin_amount: int


class StaffCashbackOut(CashbackOut):
    usta_id: UUID
    usta_name: str
    usta_phone: str = Field(alias="usta.user.phone")
    document_ref: str = Field(alias="order.document_ref")
    order_amount: int = Field(alias="order.total_amount")
    approval_reasons: list[str]
    lines: list[CashbackLineOut]

    @staticmethod
    def resolve_usta_name(accrual):
        return str(accrual.usta)


def _cashbacks():
    return CashbackAccrual.objects.select_related("order__client", "level").order_by("-created_at")


@usta_router.get("/cashbacks", response=list[CashbackOut])
@paginate
def usta_cashbacks(request, status: CashbackAccrual.Status | None = None):
    cashbacks = _cashbacks().filter(usta__user=request.auth)
    return cashbacks.filter(status=status) if status else cashbacks


@usta_router.get("/cashbacks/{cashback_id}", response=CashbackOut)
def usta_cashback(request, cashback_id: UUID):
    return get_object_or_404(_cashbacks().filter(usta__user=request.auth), pk=cashback_id)


@usta_router.get("/wallet/entries", response=list[CoinEntryOut])
@paginate
def wallet_entries(
    request,
    kind: CoinEntry.Kind | None = None,
    direction: Literal["in", "out"] | None = None,
):
    """`direction`: `in` kirim, `out` chiqim."""
    entries = services.coin_entries().filter(usta__user=request.auth)
    if kind:
        entries = entries.filter(kind=kind)
    if direction == "in":
        return entries.filter(amount__gt=0)
    return entries.filter(amount__lt=0) if direction == "out" else entries


def _staff_cashbacks():
    return _cashbacks().select_related("usta__user").prefetch_related("lines__order_item__category")


@staff_router.get("/cashbacks", response=list[StaffCashbackOut])
@paginate
def staff_cashbacks(
    request, status: CashbackAccrual.Status | None = None, usta_id: UUID | None = None
):
    cashbacks = _staff_cashbacks()
    if status:
        cashbacks = cashbacks.filter(status=status)
    return cashbacks.filter(usta_id=usta_id) if usta_id else cashbacks


@staff_router.get("/cashbacks/{cashback_id}", response=StaffCashbackOut)
def staff_cashback(request, cashback_id: UUID):
    return get_object_or_404(_staff_cashbacks(), pk=cashback_id)


@staff_router.post("/cashbacks/{cashback_id}/approve", auth=admin_only, response=StaffCashbackOut)
def approve_cashback(request, cashback_id: UUID):
    services.approve_accrual(actor=request.auth, accrual_id=cashback_id)
    return get_object_or_404(_staff_cashbacks(), pk=cashback_id)


@staff_router.post("/cashbacks/{cashback_id}/reject", auth=admin_only, response=StaffCashbackOut)
def reject_cashback(request, cashback_id: UUID, data: ReasonIn):
    services.reject_accrual(actor=request.auth, accrual_id=cashback_id, reason=data.reason)
    return get_object_or_404(_staff_cashbacks(), pk=cashback_id)


# --- Foizlar ------------------------------------------------------------------------------


class RateOut(Schema):
    level_id: UUID
    level_name: str = Field(alias="level.name")
    category_id: UUID | None
    category_name: str | None = None
    rate_bps: int
    valid_from: datetime

    @staticmethod
    def resolve_category_name(rate):
        return rate.category.name if rate.category else None


class RateChangeIn(Schema):
    level_id: UUID
    category_id: UUID | None = Field(None, description="Bo'sh: bosqichning asosiy foizi")
    rate_bps: RateBps | None = Field(None, description="Bo'sh: shu tur uchun alohida foiz o'chadi")


class RatesIn(Schema):
    rates: list[RateChangeIn] = Field(min_length=1)


class RatePreviewOut(Schema):
    level_id: UUID
    category_id: UUID | None
    old_rate_bps: int
    new_rate_bps: int
    usta_count: int
    sales_30_days: int
    coin_difference_30_days: int


@staff_router.get("/cashback-rates", response=list[RateOut])
def list_rates(request):
    return services.current_rates()


@staff_router.put("/cashback-rates", auth=admin_only, response=list[RateOut])
def update_rates(request, data: RatesIn):
    """Faqat yuborilgan qatorlar o'zgaradi. Eski cashbacklarga ta'sir qilmaydi."""
    return services.update_rates(actor=request.auth, changes=data.dict()["rates"])


@staff_router.post("/cashback-rates/preview", auth=admin_only, response=list[RatePreviewOut])
def preview_rates(request, data: RatesIn):
    """Saqlamaydi: nechta ustaga tegishi va oxirgi 30 kun savdosida coin farqi."""
    return services.preview_rates(data.dict()["rates"])
