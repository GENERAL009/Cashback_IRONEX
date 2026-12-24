import json
from datetime import date, datetime, timedelta
from decimal import Decimal
from typing import Annotated, Any, Literal
from uuid import UUID

from django.db.models import Count, Prefetch, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from ninja import Router, Schema
from ninja.pagination import paginate
from pydantic import AfterValidator, Field, StringConstraints, field_validator

from modules.core.idempotency import run_once
from modules.core.ordering import by_choice, sort
from modules.core.schemas import (
    IdempotencyKey,
    Name,
    OptionalIdempotencyKey,
    OptionalName,
    Phone,
    Reason,
    ReasonIn,
)
from modules.core.timeutils import day_start
from modules.identity.models import User
from modules.identity.permissions import admin_only, staff_only, usta_only
from modules.identity.services import create_telegram_link
from modules.loyalty import services as loyalty
from modules.loyalty.api import CoinEntryOut
from modules.loyalty.models import CashbackAccrual

from . import services
from .models import (
    Client,
    ClientAttribution,
    Lead,
    OrderItem,
    OrderPayment,
    OrderReturn,
    SalesOrder,
    Usta,
)

public_router = Router()
usta_router = Router(auth=usta_only)
staff_router = Router(auth=staff_only)

Money = Annotated[int, Field(gt=0, le=10**12, description="So'mda, butun son")]
Specialty = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=32)]
FullName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
DocumentRef = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)]


# --- Usta: profil -------------------------------------------------------------------------


class LevelShortOut(Schema):
    name: str
    rate_bps: int | None
    color: str = ""


class NextLevelOut(Schema):
    name: str
    rate_bps: int | None
    min_ball: int
    remaining: int


class UstaMeOut(Schema):
    id: UUID
    name: str
    first_name: str
    last_name: str
    phone: str = Field(alias="user.phone")
    region: str
    district: str
    experience_years: int
    specialties: list[str]
    referral_code: str
    coin_balance: int
    coin_pending: int
    ball: int
    level: LevelShortOut
    next_level: NextLevelOut | None
    spins_available: int
    telegram_linked: bool
    competition_messages: bool
    created_at: datetime

    @staticmethod
    def resolve_name(usta):
        return str(usta)

    @staticmethod
    def resolve_level(usta):
        return {"name": usta.level.name, "rate_bps": usta.rate_bps, "color": usta.level.color}

    @staticmethod
    def resolve_next_level(usta):
        return services.next_level(usta, usta.ball)

    @staticmethod
    def resolve_spins_available(usta):
        return services.spins_available(usta)

    @staticmethod
    def resolve_telegram_linked(usta):
        return hasattr(usta.user, "telegram")


class UstaMePatch(Schema):
    region: Name = None
    district: OptionalName = None
    experience_years: int = Field(None, ge=0, le=70)
    specialties: list[Specialty] = Field(None, max_length=10)
    competition_messages: bool = None


class TelegramLinkOut(Schema):
    telegram_url: str
    expires_at: datetime


def _me(request) -> Usta:
    return get_object_or_404(services.usta_queryset(), user=request.auth)


@usta_router.get("/me", response=UstaMeOut)
def usta_me(request):
    return _me(request)


@usta_router.patch("/me", response=UstaMeOut)
def update_usta_me(request, data: UstaMePatch):
    """Ism va telefon o'zgarmaydi: sovg'a shu ma'lumot bo'yicha topshiriladi."""
    changes = data.dict(exclude_unset=True)
    services.update_usta(actor=request.auth, usta=_me(request), changes=changes)
    return _me(request)


@usta_router.post("/me/telegram-link", response=TelegramLinkOut)
def telegram_link(request):
    return create_telegram_link(request.auth)


# --- Usta: mijozlar -----------------------------------------------------------------------


def _consent_required(value: bool) -> bool:
    if not value:
        raise ValueError("Mijozning roziligi kerak")
    return value


Consent = Annotated[bool, AfterValidator(_consent_required)]


class LeadIn(Schema):
    client_name: FullName
    client_phone: Phone
    category_id: UUID | None = Field(None, description="GET /usta/categories dan")
    note: str = Field("", max_length=1000)
    client_consent: Consent = Field(description="Mijoz raqamini berishga rozi bo'lgan")


PaymentStatus = Literal["unpaid", "partial", "paid"]


def _payment_status(order) -> PaymentStatus:
    if order.paid_amount >= order.total_amount - order.returned_amount:
        return "paid"
    return "partial" if order.paid_amount else "unpaid"


class LeadOrderOut(Schema):
    id: UUID
    number: str
    status: SalesOrder.Status
    payment_status: PaymentStatus
    total_amount: int
    cashback_amount: int | None
    cashback_status: CashbackAccrual.Status | None
    created_at: datetime

    @staticmethod
    def resolve_payment_status(order):
        return _payment_status(order)

    @staticmethod
    def resolve_cashback_amount(order):
        return order.cashback.coin_amount if hasattr(order, "cashback") else None

    @staticmethod
    def resolve_cashback_status(order):
        return order.cashback.status if hasattr(order, "cashback") else None


class LeadOut(Schema):
    id: UUID
    client_id: UUID
    client_name: str = Field(alias="client.full_name")
    client_phone: str = Field(alias="client.phone")
    category_id: UUID | None
    category_name: str | None
    status: Lead.Status = Field(description="`completed`: zakazi bajarilgan, o'zi qo'yiladi")
    source: Lead.Source
    note: str
    orders_count: int
    order: LeadOrderOut | None = Field(description="Shu mijoz yozuvi bo'yicha oxirgi zakaz")
    created_at: datetime

    @staticmethod
    def resolve_category_name(lead):
        return lead.category.name if lead.category else None

    @staticmethod
    def resolve_orders_count(lead):
        return len(lead.recent_orders)

    @staticmethod
    def resolve_order(lead):
        return lead.recent_orders[0] if lead.recent_orders else None


def _filter_leads(leads, *, status, category_id, search):
    if status:
        leads = leads.filter(status=status)
    if category_id:
        leads = leads.filter(category_id=category_id)
    if search:
        leads = leads.filter(
            Q(client__full_name__icontains=search) | Q(client__phone__contains=search)
        )
    return leads


@usta_router.get("/leads", response=list[LeadOut])
@paginate
def usta_leads(
    request,
    status: Lead.Status | None = None,
    category_id: UUID | None = None,
    search: str | None = None,
):
    """`search`: mijoz ismi yoki telefoni."""
    leads = services.lead_queryset().filter(usta__user=request.auth)
    return _filter_leads(leads, status=status, category_id=category_id, search=search)


@usta_router.post("/leads", response=LeadOut)
def create_usta_lead(request, data: LeadIn):
    """Mijoz boshqa ustaga biriktirilgan bo'lsa 409 `client_taken`."""
    lead = services.create_lead(
        usta=request.auth.usta,
        phone=data.client_phone,
        full_name=data.client_name,
        note=data.note,
        category_id=data.category_id,
    )
    return services.lead_queryset().get(pk=lead.pk)


# --- Ochiq: 3D konfigurator ---------------------------------------------------------------

CONTEXT_BYTES = 4096


class PublicLeadIn(Schema):
    client_name: FullName
    client_phone: Phone
    consent: Consent
    note: str = Field("", max_length=1000)
    context: dict[str, Any] = Field(
        description="Tanlangan profil, RAL, maydon, taxminiy narx. JSON, 4 KB gacha"
    )
    website: str = Field(
        "", description="Bo'sh qoldiring. Yashirin maydon: uni faqat botlar to'ldiradi"
    )

    @field_validator("context")
    @classmethod
    def context_is_small(cls, value):
        body = json.dumps(value, ensure_ascii=False)
        # PostgreSQL jsonb nol belgini qabul qilmaydi
        if len(body.encode()) > CONTEXT_BYTES or "\\u0000" in body:
            raise ValueError("Konfiguratsiya 4 KB dan oshmasin")
        return value


class PublicLeadOut(Schema):
    status: Lead.Status


@public_router.post("/leads", response=PublicLeadOut)
def create_public_lead(request, data: PublicLeadIn):
    """Konfiguratordagi "Zakaz qoldirish". Operator mijozga qo'ng'iroq qiladi."""
    if not data.website:
        services.create_public_lead(
            phone=data.client_phone,
            full_name=data.client_name,
            note=data.note,
            context=data.context,
        )
    return {"status": Lead.Status.NEW}


# --- Xodim: ustalar -----------------------------------------------------------------------


class StaffUstaOut(Schema):
    id: UUID
    first_name: str
    last_name: str
    phone: str = Field(alias="user.phone")
    region: str
    district: str
    referral_code: str
    level_id: UUID
    level_name: str = Field(alias="level.name")
    rate_bps: int | None = Field(description="Shaxsiy foiz yoki bosqichning asosiy foizi")
    personal_rate_bps: int | None
    coin_balance: int
    coin_pending: int
    ball: int
    orders_count: int
    sales_amount: int
    status: User.Status = Field(alias="user.status")
    created_at: datetime


class StaffUstaDetailOut(StaffUstaOut):
    experience_years: int
    specialties: list[str]
    spins_available: int
    telegram_linked: bool
    next_level: NextLevelOut | None
    clients_count: int

    @staticmethod
    def resolve_spins_available(usta):
        return services.spins_available(usta)

    @staticmethod
    def resolve_telegram_linked(usta):
        return hasattr(usta.user, "telegram")

    @staticmethod
    def resolve_next_level(usta):
        return services.next_level(usta, usta.ball)

    @staticmethod
    def resolve_clients_count(usta):
        return usta.attributions.values("client").distinct().count()


class StaffUstaPatch(Schema):
    first_name: Name = None
    last_name: Name = None
    region: Name = None
    district: OptionalName = None
    experience_years: int = Field(None, ge=0, le=70)
    specialties: list[Specialty] = Field(None, max_length=10)
    personal_rate_bps: int | None = Field(None, ge=0, le=10_000)


class CoinAdjustmentIn(Schema):
    amount: Annotated[int, Field(ge=-(10**10), le=10**10, description="Manfiy: ayirish")]
    reason: Reason

    @field_validator("amount")
    @classmethod
    def not_zero(cls, value):
        if value == 0:
            raise ValueError("Summa 0 bo'lmasin")
        return value


UstaOrdering = Literal[
    "first_name",
    "-first_name",
    "level",
    "-level",
    "ball",
    "-ball",
    "coin_balance",
    "-coin_balance",
    "sales_amount",
    "-sales_amount",
    "orders_count",
    "-orders_count",
    "created_at",
    "-created_at",
]


def _staff_ustas():
    return services.with_sales(services.usta_queryset())


@staff_router.get("/ustas", response=list[StaffUstaOut])
@paginate
def list_ustas(
    request,
    search: str | None = None,
    level_id: UUID | None = None,
    region: str | None = None,
    status: User.Status | None = None,
    ordering: UstaOrdering = "-created_at",
):
    ustas = _staff_ustas()
    if search:
        # "Jasur Karimov" ham, faqat familiya ham topilsin
        for word in search.split():
            ustas = ustas.filter(
                Q(first_name__icontains=word)
                | Q(last_name__icontains=word)
                | Q(user__phone__contains=word)
                | Q(referral_code__icontains=word)
            )
    if level_id:
        ustas = ustas.filter(level_id=level_id)
    if region:
        ustas = ustas.filter(region=region)
    if status:
        ustas = ustas.filter(user__status=status)
    return sort(ustas, ordering, {"level": "level__position"})


@staff_router.get("/ustas/{usta_id}", response=StaffUstaDetailOut)
def get_usta(request, usta_id: UUID):
    return get_object_or_404(_staff_ustas(), pk=usta_id)


@staff_router.patch("/ustas/{usta_id}", auth=admin_only, response=StaffUstaDetailOut)
def update_usta(request, usta_id: UUID, data: StaffUstaPatch):
    """`personal_rate_bps: null` shaxsiy foizni olib tashlaydi."""
    usta = get_object_or_404(Usta, pk=usta_id)
    services.update_usta(actor=request.auth, usta=usta, changes=data.dict(exclude_unset=True))
    return _staff_ustas().get(pk=usta_id)


@staff_router.post("/ustas/{usta_id}/block", auth=admin_only, response=StaffUstaDetailOut)
def block_usta(request, usta_id: UUID, data: ReasonIn):
    usta = get_object_or_404(Usta.objects.select_related("user"), pk=usta_id)
    services.block_usta(actor=request.auth, usta=usta, blocked=True, reason=data.reason)
    return _staff_ustas().get(pk=usta_id)


@staff_router.post("/ustas/{usta_id}/unblock", auth=admin_only, response=StaffUstaDetailOut)
def unblock_usta(request, usta_id: UUID, data: ReasonIn):
    usta = get_object_or_404(Usta.objects.select_related("user"), pk=usta_id)
    services.block_usta(actor=request.auth, usta=usta, blocked=False, reason=data.reason)
    return _staff_ustas().get(pk=usta_id)


@staff_router.post("/ustas/{usta_id}/coin-adjustments", auth=admin_only, response=CoinEntryOut)
def adjust_coins(request, usta_id: UUID, data: CoinAdjustmentIn, key: IdempotencyKey):
    """Balansni manfiyga tushirib bo'lmaydi."""
    get_object_or_404(Usta, pk=usta_id)
    return run_once(
        user_id=request.auth.pk,
        scope=f"adjust:{usta_id}",
        key=key,
        payload=data.dict(),
        schema=CoinEntryOut,
        action=lambda: loyalty.adjust_coins(
            actor=request.auth, usta_id=usta_id, key=f"{request.auth.pk}:{key}", **data.dict()
        ),
    )


@staff_router.get("/ustas/{usta_id}/wallet-entries", response=list[CoinEntryOut])
@paginate
def usta_wallet_entries(request, usta_id: UUID):
    return loyalty.coin_entries().filter(usta_id=usta_id)


# --- Xodim: mijozlar ----------------------------------------------------------------------


class StaffLeadOut(LeadOut):
    """Saytdan kelgan so'rovda usta maydonlari null."""

    usta_id: UUID | None
    usta_name: str | None
    usta_phone: str | None
    context: dict[str, Any] = Field(description="3D konfiguratorda tanlangani")

    @staticmethod
    def resolve_usta_name(lead):
        return str(lead.usta) if lead.usta else None

    @staticmethod
    def resolve_usta_phone(lead):
        return lead.usta.user.phone if lead.usta else None


class LeadPatch(Schema):
    status: Literal["new", "contacted", "lost"] = None
    note: str = Field(None, max_length=1000)


class ClientOut(Schema):
    id: UUID
    full_name: str
    phone: str
    orders_count: int
    usta_id: UUID | None
    usta_name: str | None
    attributed_until: datetime | None
    created_at: datetime

    @staticmethod
    def _current(client):
        return client.current_attributions[0] if client.current_attributions else None

    @staticmethod
    def resolve_usta_id(client):
        current = ClientOut._current(client)
        return current.usta_id if current else None

    @staticmethod
    def resolve_usta_name(client):
        current = ClientOut._current(client)
        return str(current.usta) if current else None

    @staticmethod
    def resolve_attributed_until(client):
        current = ClientOut._current(client)
        return current.ends_at if current else None


class ReassignIn(Schema):
    usta_id: UUID | None = Field(description="Bo'sh: biriktirish bekor qilinadi")
    reason: Reason
    include_open_orders: bool = False


LeadOrdering = Literal[
    "client_name", "-client_name", "status", "-status", "created_at", "-created_at"
]


@staff_router.get("/leads", response=list[StaffLeadOut])
@paginate
def list_leads(
    request,
    status: Lead.Status | None = None,
    source: Lead.Source | None = None,
    usta_id: UUID | None = None,
    category_id: UUID | None = None,
    search: str | None = None,
    ordering: LeadOrdering = "-created_at",
):
    leads = services.lead_queryset()
    if source:
        leads = leads.filter(source=source)
    if usta_id:
        leads = leads.filter(usta_id=usta_id)
    leads = _filter_leads(leads, status=status, category_id=category_id, search=search)
    columns = {"client_name": "client__full_name", "status": by_choice("status", Lead.Status)}
    return sort(leads, ordering, columns)


@staff_router.get("/leads/{lead_id}", response=StaffLeadOut)
def get_lead(request, lead_id: UUID):
    return get_object_or_404(services.lead_queryset(), pk=lead_id)


@staff_router.patch("/leads/{lead_id}", response=StaffLeadOut)
def update_lead(request, lead_id: UUID, data: LeadPatch):
    changes = data.dict(exclude_unset=True)
    services.update_lead(actor=request.auth, lead_id=lead_id, changes=changes)
    return services.lead_queryset().get(pk=lead_id)


def _clients():
    now = timezone.now()
    current = ClientAttribution.objects.filter(starts_at__lte=now, ends_at__gt=now)
    return (
        Client.objects.annotate(orders_count=Count("orders"))
        .prefetch_related(
            Prefetch("attributions", current.select_related("usta"), to_attr="current_attributions")
        )
        .order_by("-created_at")
    )


@staff_router.get("/clients", response=list[ClientOut])
@paginate
def list_clients(request, search: str | None = None):
    clients = _clients()
    if search:
        clients = clients.filter(Q(full_name__icontains=search) | Q(phone__contains=search))
    return clients


@staff_router.post("/clients/{client_id}/reassign", auth=admin_only, response=ClientOut)
def reassign_client(request, client_id: UUID, data: ReassignIn):
    services.reassign_client(actor=request.auth, client_id=client_id, **data.dict())
    return _clients().get(pk=client_id)


# --- Xodim: zakazlar ----------------------------------------------------------------------


class OrderItemIn(Schema):
    category_id: UUID
    title: FullName
    quantity: Annotated[Decimal, Field(gt=0, max_digits=12, decimal_places=3)]
    unit: OrderItem.Unit
    amount: Annotated[Money, Field(description="Qatorning chegirmadan keyingi summasi")]
    cashback_eligible: bool = True


class OrderIn(Schema):
    """Mijoz uch yo'ldan biri bilan beriladi: lead_id, client_id yoki telefon va ism."""

    lead_id: UUID | None = None
    client_id: UUID | None = None
    client_phone: Phone | None = None
    client_name: FullName | None = None
    usta_id: UUID | None = None
    referral_code: str | None = None
    document_ref: DocumentRef
    service_amount: int = Field(0, ge=0, le=10**12, description="Yetkazish va o'rnatish")
    note: str = Field("", max_length=1000)
    items: list[OrderItemIn] = Field(min_length=1, max_length=100)


class OrderPatch(Schema):
    document_ref: DocumentRef = None
    service_amount: int = Field(None, ge=0, le=10**12)
    note: str = Field(None, max_length=1000)
    items: list[OrderItemIn] = Field(None, min_length=1, max_length=100)


class TransitionIn(Schema):
    status: Literal["confirmed", "in_production", "completed", "cancelled"]
    reason: str = Field("", max_length=255)


class PaymentIn(Schema):
    amount: Money
    method: OrderPayment.Method
    paid_at: datetime | None = None


class OrderOut(Schema):
    id: UUID
    number: str
    document_ref: str
    client_id: UUID
    client_name: str = Field(alias="client.full_name")
    client_phone: str = Field(alias="client.phone")
    usta_id: UUID | None
    usta_name: str | None
    categories: list[str]
    status: SalesOrder.Status
    payment_status: PaymentStatus
    total_amount: int
    eligible_amount: int
    service_amount: int
    paid_amount: int
    returned_amount: int
    cashback_id: UUID | None
    cashback_amount: int | None
    cashback_status: CashbackAccrual.Status | None
    completed_at: datetime | None
    created_at: datetime

    @staticmethod
    def resolve_usta_name(order):
        return str(order.usta) if order.usta else None

    @staticmethod
    def resolve_categories(order):
        return list(dict.fromkeys(item.category.name for item in order.items.all()))

    @staticmethod
    def resolve_payment_status(order):
        return _payment_status(order)

    @staticmethod
    def resolve_cashback_id(order):
        return order.cashback.pk if hasattr(order, "cashback") else None

    @staticmethod
    def resolve_cashback_amount(order):
        return order.cashback.coin_amount if hasattr(order, "cashback") else None

    @staticmethod
    def resolve_cashback_status(order):
        return order.cashback.status if hasattr(order, "cashback") else None


class OrderItemOut(Schema):
    id: UUID
    category_id: UUID
    category_name: str = Field(alias="category.name")
    title: str
    quantity: Decimal
    unit: OrderItem.Unit
    amount: int
    cashback_eligible: bool


class PaymentOut(Schema):
    id: UUID
    amount: int
    method: str
    paid_at: datetime


class ReturnItem(Schema):
    order_item_id: UUID
    amount: Money


class ReturnOut(Schema):
    id: UUID
    order_id: UUID
    order_number: str = Field(alias="order.number")
    items: list[ReturnItem]
    amount: int
    status: OrderReturn.Status
    reason: str
    document_ref: str
    reject_reason: str
    requested_by: str | None
    created_at: datetime

    @staticmethod
    def resolve_requested_by(order_return):
        user = order_return.requested_by
        return user.full_name or user.phone if user else None


class ReturnIn(Schema):
    items: list[ReturnItem] = Field(min_length=1)
    reason: Reason
    document_ref: str = Field("", max_length=64)


class OrderDetailOut(OrderOut):
    note: str
    lead_id: UUID | None
    items: list[OrderItemOut]
    payments: list[PaymentOut]
    returns: list[ReturnOut]


def _orders():
    return (
        SalesOrder.objects.select_related("client", "usta", "cashback")
        .prefetch_related("items__category")
        .order_by("-created_at")
    )


def _order(order_id: UUID) -> SalesOrder:
    orders = _orders().prefetch_related("payments", "returns__requested_by")
    return get_object_or_404(orders, pk=order_id)


OrderOrdering = Literal[
    "number",
    "-number",
    "client_name",
    "-client_name",
    "total_amount",
    "-total_amount",
    "created_at",
    "-created_at",
]


@staff_router.get("/orders", response=list[OrderOut])
@paginate
def list_orders(
    request,
    status: SalesOrder.Status | None = None,
    usta_id: UUID | None = None,
    client_id: UUID | None = None,
    category_id: UUID | None = None,
    payment_status: PaymentStatus | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    search: str | None = None,
    ordering: OrderOrdering = "-created_at",
):
    """`search`: zakaz raqami, hujjat, mijoz ismi yoki telefoni. Sanalar yaratilgan kun bo'yicha."""
    orders = _orders()
    if status:
        orders = orders.filter(status=status)
    if usta_id:
        orders = orders.filter(usta_id=usta_id)
    if client_id:
        orders = orders.filter(client_id=client_id)
    if category_id:
        with_category = OrderItem.objects.filter(category_id=category_id).values("order")
        orders = orders.filter(pk__in=with_category)
    if payment_status == "paid":
        orders = orders.filter(paid_amount__gte=services.NET_AMOUNT)
    elif payment_status:
        orders = orders.filter(paid_amount__lt=services.NET_AMOUNT)
        partial = Q(paid_amount__gt=0)
        orders = orders.filter(partial if payment_status == "partial" else ~partial)
    if date_from:
        orders = orders.filter(created_at__gte=day_start(date_from))
    if date_to:
        orders = orders.filter(created_at__lt=day_start(date_to + timedelta(days=1)))
    if search:
        orders = orders.filter(
            Q(number__icontains=search)
            | Q(document_ref__icontains=search)
            | Q(client__full_name__icontains=search)
            | Q(client__phone__contains=search)
        )
    return sort(orders, ordering, {"client_name": "client__full_name"})


@staff_router.post("/orders", response=OrderDetailOut)
def create_order(request, data: OrderIn, key: OptionalIdempotencyKey = None):
    """Mijoz ustaga biriktirilgan bo'lsa, zakaz o'z-o'zidan shu ustaga yoziladi."""
    return run_once(
        user_id=request.auth.pk,
        scope="order",
        key=key,
        payload=data.dict(),
        schema=OrderDetailOut,
        action=lambda: _order(services.create_order(actor=request.auth, **data.dict()).pk),
    )


@staff_router.get("/orders/{order_id}", response=OrderDetailOut)
def get_order(request, order_id: UUID):
    return _order(order_id)


@staff_router.patch("/orders/{order_id}", response=OrderDetailOut)
def update_order(request, order_id: UUID, data: OrderPatch):
    """Bajarilguncha o'zgaradi. `items` yuborilsa, ro'yxat to'liq almashtiriladi."""
    changes = data.dict(exclude_unset=True)
    services.update_order(actor=request.auth, order_id=order_id, changes=changes)
    return _order(order_id)


@staff_router.post("/orders/{order_id}/payments", response=OrderDetailOut)
def add_payment(request, order_id: UUID, data: PaymentIn, key: OptionalIdempotencyKey = None):
    def action():
        services.add_payment(actor=request.auth, order_id=order_id, **data.dict())
        return _order(order_id)

    return run_once(
        user_id=request.auth.pk,
        scope=f"payment:{order_id}",
        key=key,
        payload=data.dict(),
        schema=OrderDetailOut,
        action=action,
    )


@staff_router.post("/orders/{order_id}/transition", response=OrderDetailOut)
def transition_order(request, order_id: UUID, data: TransitionIn):
    """draft → confirmed → in_production → completed. Bajarilguncha cancelled mumkin.

    Zakaz bajarilgan va to'liq to'langan bo'lsa, cashback o'zi yaratiladi.
    """
    services.transition_order(actor=request.auth, order_id=order_id, **data.dict())
    return _order(order_id)


# --- Xodim: qaytarish ---------------------------------------------------------------------


def _returns():
    return OrderReturn.objects.select_related("order", "requested_by").order_by("-created_at")


@staff_router.get("/returns", response=list[ReturnOut])
@paginate
def list_returns(request, status: OrderReturn.Status | None = None):
    return _returns().filter(status=status) if status else _returns()


@staff_router.post("/orders/{order_id}/returns", response=ReturnOut)
def request_return(request, order_id: UUID, data: ReturnIn):
    """So'rov yaratadi. Coin va ball faqat Admin tasdiqlagach ayiriladi."""
    return services.request_return(actor=request.auth, order_id=order_id, **data.dict())


@staff_router.post("/returns/{return_id}/approve", auth=admin_only, response=ReturnOut)
def approve_return(request, return_id: UUID):
    services.approve_return(actor=request.auth, return_id=return_id)
    return _returns().get(pk=return_id)


@staff_router.post("/returns/{return_id}/reject", auth=admin_only, response=ReturnOut)
def reject_return(request, return_id: UUID, data: ReasonIn):
    services.reject_return(actor=request.auth, return_id=return_id, reason=data.reason)
    return _returns().get(pk=return_id)
