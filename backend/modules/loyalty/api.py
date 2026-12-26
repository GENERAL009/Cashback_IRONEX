from datetime import date, datetime, timedelta
from typing import Annotated, Literal
from uuid import UUID

from django.db.models import Q
from django.shortcuts import get_object_or_404
from ninja import Router, Schema
from ninja.pagination import paginate
from pydantic import Field, StringConstraints, field_validator

from modules.core.idempotency import run_once
from modules.core.ordering import sort
from modules.core.schemas import IdempotencyKey, Name, Reason
from modules.core.timeutils import day_start
from modules.identity.permissions import admin_only, staff_only, usta_only

from . import services
from .models import CoinEntry, CoinGrant, Wallet

public_router = Router()
usta_router = Router(auth=usta_only)
staff_router = Router(auth=staff_only)

Color = Annotated[str, StringConstraints(pattern=r"^(#[0-9a-fA-F]{6})?$")]
MinCoins = Annotated[
    int, Field(ge=0, le=10**12, description="Oxirgi `level_window_days` kunda korxonadan olingan")
]


class PublicLevelOut(Schema):
    name: str
    min_coins: int
    position: int
    color: str


class LevelOut(PublicLevelOut):
    id: UUID
    is_active: bool


class StaffLevelOut(LevelOut):
    usta_count: int


class LevelIn(Schema):
    name: Name
    min_coins: MinCoins
    color: Color = ""


class LevelPatch(Schema):
    name: Name = None
    min_coins: MinCoins = None
    color: Color = None
    is_active: bool = None


class LevelRowIn(Schema):
    id: UUID
    min_coins: MinCoins


class LevelsIn(Schema):
    levels: list[LevelRowIn] = Field(min_length=1, max_length=50)


class LevelDropOut(Schema):
    """Usta boshqa coin olmasa, qachon bitta bosqichga tushadi."""

    date: date
    level_name: str
    coins_needed: int = Field(description="Shu kungacha yana shuncha coin olsa, tushmaydi")

    @staticmethod
    def resolve_level_name(drop):
        return drop["level"].name


@public_router.get("/levels", response=list[PublicLevelOut])
def public_levels(request):
    return services.list_levels()


@usta_router.get("/levels", response=list[LevelOut])
def usta_levels(request):
    return services.list_levels()


@staff_router.get("/levels", response=list[StaffLevelOut])
def staff_levels(request, include_inactive: bool = False):
    return services.list_levels(include_inactive)


@staff_router.put("/levels", auth=admin_only, response=list[StaffLevelOut])
def update_levels(request, data: LevelsIn):
    """Chegaralar jadvali. Hamma ustaning bosqichi darhol qayta hisoblanadi."""
    services.save_levels(actor=request.auth, rows=data.dict()["levels"])
    return services.list_levels()


@staff_router.post("/levels", auth=admin_only, response=StaffLevelOut)
def create_level(request, data: LevelIn):
    """Yangi bosqich oxiriga qo'shiladi, chegarasi oldingisidan katta bo'lishi kerak."""
    level = services.save_level(actor=request.auth, level_id=None, changes=data.dict())
    return services.list_levels(include_inactive=True).get(pk=level.pk)


@staff_router.patch("/levels/{level_id}", auth=admin_only, response=StaffLevelOut)
def update_level(request, level_id: UUID, data: LevelPatch):
    changes = data.dict(exclude_unset=True)
    services.save_level(actor=request.auth, level_id=level_id, changes=changes)
    return services.list_levels(include_inactive=True).get(pk=level_id)


# --- Hamyon -------------------------------------------------------------------------------


class CoinEntryOut(Schema):
    id: UUID
    amount: int
    kind: CoinEntry.Kind = Field(
        description="`grant`: admin bergan, `adjustment`: tuzatish. `cashback*`: eski yozuvlar"
    )
    balance_after: int
    comment: str
    ref_type: str
    ref_id: UUID | None
    created_at: datetime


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


# --- Coin berish --------------------------------------------------------------------------


class CoinGrantIn(Schema):
    amount: int = Field(
        ge=-(10**10), le=10**10, description="Coin. Manfiy son adashib berilganini qaytarib oladi"
    )
    reason: Reason = Field(description="Usta ham ko'radi")

    @field_validator("amount")
    @classmethod
    def not_zero(cls, amount):
        if amount == 0:
            raise ValueError("Coin miqdorini kiriting")
        return amount


class CoinGrantOut(Schema):
    id: UUID
    usta_id: UUID
    usta_name: str
    usta_phone: str = Field(alias="usta.user.phone")
    amount: int
    reason: str
    created_by_name: str
    created_at: datetime

    @staticmethod
    def resolve_usta_name(grant):
        return str(grant.usta)

    @staticmethod
    def resolve_created_by_name(grant):
        return grant.created_by.full_name or grant.created_by.phone


GrantOrdering = Literal["created_at", "-created_at", "amount", "-amount"]


@staff_router.post("/ustas/{usta_id}/coin-grants", auth=admin_only, response=CoinGrantOut)
def grant_coins(request, usta_id: UUID, data: CoinGrantIn, key: IdempotencyKey):
    """Coinni faqat admin beradi. Bosqich va reyting ham shu coindan hisoblanadi.

    Balans 0 dan pastga tushmaydi: 409 `insufficient_coins`.
    """
    get_object_or_404(Wallet, usta_id=usta_id)
    return run_once(
        user_id=request.auth.pk,
        scope=f"grant:{usta_id}",
        key=key,
        payload=data.dict(),
        schema=CoinGrantOut,
        action=lambda: services.grant_coins(actor=request.auth, usta_id=usta_id, **data.dict()),
    )


@staff_router.get("/coin-grants", response=list[CoinGrantOut])
@paginate
def list_coin_grants(
    request,
    usta_id: UUID | None = None,
    search: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    ordering: GrantOrdering = "-created_at",
):
    """Kim, kimga, qachon, qancha va nima uchun berdi. `search`: usta ismi yoki telefoni."""
    grants = CoinGrant.objects.select_related("usta__user", "created_by")
    if usta_id:
        grants = grants.filter(usta_id=usta_id)
    for word in (search or "").split():
        grants = grants.filter(
            Q(usta__first_name__icontains=word)
            | Q(usta__last_name__icontains=word)
            | Q(usta__user__phone__contains=word)
        )
    if date_from:
        grants = grants.filter(created_at__gte=day_start(date_from))
    if date_to:
        grants = grants.filter(created_at__lt=day_start(date_to + timedelta(days=1)))
    return sort(grants, ordering)
