import re
import secrets
from collections import defaultdict
from datetime import datetime, timedelta
from uuid import UUID

from django.db import connection, transaction
from django.db.models import Count, F, OuterRef, Prefetch, Q, Subquery, Sum
from django.db.models.functions import Coalesce
from django.utils import timezone

from modules.audit.services import record
from modules.core import ratelimit
from modules.core.db import unique_or
from modules.core.errors import AppError
from modules.core.request import client_ip
from modules.core.services import get_setting
from modules.identity.models import User
from modules.identity.services import set_blocked
from modules.loyalty import services as loyalty
from modules.notifications.services import publish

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

Order = SalesOrder.Status
OPEN_STATUSES = (Order.DRAFT, Order.CONFIRMED, Order.IN_PRODUCTION)
TRANSITIONS = {
    Order.DRAFT: {Order.CONFIRMED, Order.CANCELLED},
    Order.CONFIRMED: {Order.IN_PRODUCTION, Order.CANCELLED},
    Order.IN_PRODUCTION: {Order.COMPLETED, Order.CANCELLED},
}
# Savdo: qaytarilgan tovarsiz
NET_AMOUNT = F("total_amount") - F("returned_amount")
# Ustaga birinchi usta haqida hech narsa aytilmaydi (docs 2.5)
CLIENT_TAKEN = ("client_taken", "Bu mijoz allaqachon ro'yxatda")


def _not_found() -> AppError:
    return AppError("not_found", "Topilmadi", 404)


# --- Usta ---------------------------------------------------------------------------------


def _new_referral_code(first_name: str) -> str:
    """JASUR-4821. Kirill yoki boshqa yozuvdagi ism uchun USTA-4821."""
    name = re.sub(r"[^A-Z]", "", first_name.upper())[:12] or "USTA"
    for digits in (4, 4, 4, 6, 6, 8):
        code = f"{name}-{secrets.randbelow(10**digits):0{digits}d}"
        if not Usta.objects.filter(referral_code=code).exists():
            return code
    raise RuntimeError("Referal kod yaratilmadi")


@transaction.atomic
def create_usta(*, phone: str, application_id: UUID | None = None, **profile) -> Usta:
    """Foydalanuvchi, profil va bo'sh hamyon birga yaratiladi (docs 3.3)."""
    full_name = f"{profile['first_name']} {profile['last_name']}"
    with unique_or("phone_exists", "Bu telefon bilan foydalanuvchi bor"):
        user = User.objects.create_user(phone, role=User.Role.USTA, full_name=full_name)
    level = loyalty.first_level()
    usta = Usta.objects.create(
        user=user,
        application_id=application_id,
        referral_code=_new_referral_code(profile["first_name"]),
        level=level,
        level_min_ball=level.min_ball,
        **profile,
    )
    loyalty.open_wallet(usta.pk)
    return usta


def usta_queryset():
    """Ro'yxat va kabinet uchun: balans, kutilayotgan coin, ball va foiz bilan."""
    return (
        Usta.objects.select_related("user", "level", "wallet")
        .annotate(
            coin_balance=F("wallet__balance"),
            coin_pending=loyalty.pending_expression(),
            ball=loyalty.ball_expression(),
            rate_bps=Coalesce(F("personal_rate_bps"), loyalty.base_rate_expression()),
        )
        .order_by("-created_at")
    )


def with_sales(ustas):
    completed = SalesOrder.objects.filter(usta=OuterRef("pk"), status=Order.COMPLETED)
    totals = completed.order_by().values("usta")
    return ustas.annotate(
        orders_count=Coalesce(Subquery(totals.annotate(n=Count("pk")).values("n")), 0),
        sales_amount=Coalesce(Subquery(totals.annotate(n=Sum(NET_AMOUNT)).values("n")), 0),
    )


def spins_available(usta: Usta) -> int:
    # Bog'lanish orqali olinadi: crm promo ni import qilmaydi (docs 4.3)
    return usta.spin_grants.filter(used_at=None, expires_at__gt=timezone.now()).count()


def next_level(usta: Usta, ball: int) -> dict | None:
    level = loyalty.list_levels().filter(position__gt=usta.level.position).first()
    if level is None:
        return None
    return {
        "name": level.name,
        "rate_bps": level.rate_bps,
        "min_ball": level.min_ball,
        "remaining": max(level.min_ball - ball, 0),
    }


@transaction.atomic
def update_usta(*, actor, usta: Usta, changes: dict) -> Usta:
    if changes.get("personal_rate_bps") is not None:
        maximum = get_setting("max_rate_bps")
        if changes["personal_rate_bps"] > maximum:
            raise AppError("rate_out_of_range", f"Foiz {maximum / 100:g}% dan oshmasin", 422)
    before = {field: getattr(usta, field) for field in changes}
    for field, value in changes.items():
        setattr(usta, field, value)
    usta.save(update_fields=[*changes, "updated_at"])
    if {"first_name", "last_name"} & changes.keys():
        User.objects.filter(pk=usta.user_id).update(full_name=str(usta))
    record(actor=actor, action="usta.updated", obj=usta, before=before, after=changes)
    return usta


def block_usta(*, actor, usta: Usta, blocked: bool, reason: str) -> None:
    set_blocked(actor=actor, user=usta.user, blocked=blocked, reason=reason)


# --- Mijoz va biriktirish -----------------------------------------------------------------


def _lock_client(phone: str, full_name: str) -> Client:
    client, _ = Client.objects.get_or_create(phone=phone, defaults={"full_name": full_name})
    return Client.objects.select_for_update().get(pk=client.pk)


def active_attribution(client: Client) -> ClientAttribution | None:
    now = timezone.now()
    return (
        client.attributions.filter(starts_at__lte=now, ends_at__gt=now)
        .select_related("usta__user")
        .first()
    )


def _attribute(client: Client, usta: Usta, *, actor=None, reason: str = "") -> ClientAttribution:
    now = timezone.now()
    return ClientAttribution.objects.create(
        client=client,
        usta=usta,
        starts_at=now,
        ends_at=now + timedelta(days=get_setting("client_attribution_days")),
        reason=reason,
        created_by=actor,
    )


def _has_direct_open_order(client: Client) -> bool:
    """Usta yozdirishidan oldin o'zi kelgan mijoz ustaga biriktirilmaydi (docs 2.5, 5-band)."""
    return client.orders.filter(usta=None, status__in=OPEN_STATUSES).exists()


def _claim_client(client: Client, usta: Usta) -> None:
    current = active_attribution(client)
    if current:
        if current.usta_id != usta.pk:
            raise AppError(*CLIENT_TAKEN)
        return
    if _has_direct_open_order(client):
        raise AppError(*CLIENT_TAKEN)
    _attribute(client, usta)


def lead_queryset():
    """Ro'yxatlar uchun: mijoz, mahsulot turi va zakazlari (yangisi birinchi) bilan."""
    orders = SalesOrder.objects.select_related("cashback").order_by("-created_at", "-id")
    return (
        Lead.objects.select_related("client", "category", "usta__user")
        .prefetch_related(Prefetch("orders", orders, to_attr="recent_orders"))
        .order_by("-created_at")
    )


@transaction.atomic
def create_lead(
    *, usta: Usta, phone: str, full_name: str, note: str = "", category_id: UUID | None = None
) -> Lead:
    # Raqamlarni birma-bir kiritib, kim mijoz ekanini tekshirib chiqishga qarshi
    ratelimit.hit(f"lead:{usta.pk}", 30, 3600, strict=False)
    category_model = Lead._meta.get_field("category").related_model
    if category_id and not category_model.objects.filter(pk=category_id).exists():
        raise AppError("category_not_found", "Mahsulot turi topilmadi", 404)
    client = _lock_client(phone, full_name)
    _claim_client(client, usta)
    active = client.leads.filter(usta=usta, status__in=[Lead.Status.NEW, Lead.Status.CONTACTED])
    if active.exists():
        raise AppError("lead_exists", "Siz bu mijozni allaqachon yozdirgansiz")
    lead = Lead.objects.create(usta=usta, client=client, note=note, category_id=category_id)
    publish("lead.created", lead_id=str(lead.pk))
    return lead


@transaction.atomic
def create_public_lead(*, phone: str, full_name: str, note: str, context: dict) -> Lead:
    """Saytdagi 3D konfiguratordan, ustasiz. Mijoz ustaga biriktirilmaydi.

    U avval biror ustaga biriktirilgan bo'lsa, zakaz baribir o'sha ustaga yoziladi.
    """
    ratelimit.hit(f"public-lead-ip:{client_ip()}", 30, 3600, strict=False)
    ratelimit.hit(f"public-lead-phone:{phone}", 5, 3600, strict=False)
    client, _ = Client.objects.get_or_create(phone=phone, defaults={"full_name": full_name})
    lead = Lead.objects.create(
        client=client, source=Lead.Source.CONFIGURATOR_3D, note=note, context=context
    )
    publish("lead.created", lead_id=str(lead.pk))
    return lead


@transaction.atomic
def update_lead(*, actor, lead_id: UUID, changes: dict) -> Lead:
    lead = Lead.objects.select_for_update().filter(pk=lead_id).first()
    if lead is None:
        raise _not_found()
    before = {field: getattr(lead, field) for field in changes}
    for field, value in changes.items():
        setattr(lead, field, value)
    lead.save()
    record(actor=actor, action="lead.updated", obj=lead, before=before, after=changes)
    return lead


@transaction.atomic
def reassign_client(
    *, actor, client_id: UUID, usta_id: UUID | None, reason: str, include_open_orders: bool
) -> Client:
    """Bahsli holat (docs 2.5, 6-band). `usta_id` bo'sh bo'lsa, biriktirish bekor qilinadi."""
    client = Client.objects.select_for_update().filter(pk=client_id).first()
    usta = Usta.objects.filter(pk=usta_id).first() if usta_id else None
    if client is None or (usta_id and usta is None):
        raise _not_found()
    current = active_attribution(client)
    if (current.usta_id if current else None) == usta_id:
        raise AppError("already_assigned", "Mijoz allaqachon shu holatda")
    if current:
        current.ends_at = timezone.now()
        current.save(update_fields=["ends_at"])
    if usta:
        _attribute(client, usta, actor=actor, reason=reason)
    if include_open_orders:
        client.orders.filter(status__in=OPEN_STATUSES).update(usta=usta)
    record(
        actor=actor,
        action="client.reassigned",
        obj=client,
        before={"usta_id": str(current.usta_id) if current else None},
        after={
            "usta_id": str(usta_id) if usta_id else None,
            "reason": reason,
            "include_open_orders": include_open_orders,
        },
    )
    return client


# --- Zakaz --------------------------------------------------------------------------------


def _next_number() -> str:
    with connection.cursor() as cursor:
        cursor.execute("SELECT nextval('crm_order_number_seq')")
        number = cursor.fetchone()[0]
    return f"{timezone.localdate():%Y}-{number:06d}"


def _set_items(order: SalesOrder, items: list[dict]) -> None:
    category_model = OrderItem._meta.get_field("category").related_model
    category_ids = {item["category_id"] for item in items}
    if category_model.objects.filter(pk__in=category_ids).count() != len(category_ids):
        raise AppError("category_not_found", "Mahsulot turi topilmadi", 404)
    order.items.all().delete()
    OrderItem.objects.bulk_create(OrderItem(order=order, **item) for item in items)


def _recalculate(order: SalesOrder) -> None:
    totals = order.items.aggregate(
        total=Sum("amount"), eligible=Sum("amount", filter=Q(cashback_eligible=True))
    )
    order.eligible_amount = totals["eligible"] or 0
    order.total_amount = (totals["total"] or 0) + order.service_amount
    if order.paid_amount > order.total_amount:
        raise AppError("total_below_paid", "Zakaz summasi to'langan summadan kam bo'lib qoldi")


def _order_usta(client: Client, usta: Usta | None) -> Usta | None:
    """Mijoz biriktirilgan ustaga hisoblanadi. Referal kod yangi mijozni biriktiradi."""
    current = active_attribution(client)
    if usta is None:
        return current.usta if current else None
    if current and current.usta_id != usta.pk:
        raise AppError(
            "client_taken",
            f"Mijoz {current.usta} ustaga biriktirilgan. Buni faqat Admin o'zgartiradi",
        )
    if not current:
        if _has_direct_open_order(client):
            raise AppError("client_has_open_order", "Mijozning ustasiz ochiq zakazi bor")
        _attribute(client, usta)
    return usta


@transaction.atomic
def create_order(
    *,
    actor,
    client_id: UUID | None,
    client_phone: str | None,
    client_name: str | None,
    lead_id: UUID | None,
    usta_id: UUID | None,
    referral_code: str | None,
    document_ref: str,
    service_amount: int,
    note: str,
    items: list[dict],
) -> SalesOrder:
    lead = None
    if lead_id:
        lead = Lead.objects.select_related("client", "usta").filter(pk=lead_id).first()
        if lead is None:
            raise _not_found()
        client = Client.objects.select_for_update().get(pk=lead.client_id)
    elif client_id:
        client = Client.objects.select_for_update().filter(pk=client_id).first()
        if client is None:
            raise _not_found()
    elif client_phone and client_name:
        client = _lock_client(client_phone, client_name)
    else:
        raise AppError("client_required", "Mijozni tanlang yoki telefon va ismini kiriting", 422)

    usta = None
    if usta_id or referral_code:
        by = {"pk": usta_id} if usta_id else {"referral_code__iexact": referral_code.strip()}
        usta = Usta.objects.filter(**by).first()
        if usta is None:
            raise AppError("usta_not_found", "Usta topilmadi", 404)

    order = SalesOrder(
        number=_next_number(),
        document_ref=document_ref,
        client=client,
        usta=_order_usta(client, usta),
        service_amount=service_amount,
        note=note,
        created_by=actor,
    )
    if lead is None:
        # Avval ustaning o'zi yozdirgani, bo'lmasa saytdan qoldirilgan so'rov
        lead = (
            client.leads.filter(Q(usta=order.usta) | Q(usta=None))
            .exclude(status__in=[Lead.Status.ORDERED, Lead.Status.COMPLETED])
            .order_by(F("usta").desc(nulls_last=True), "-created_at")
            .first()
        )
    order.lead = lead
    order.save()
    _set_items(order, items)
    _recalculate(order)
    order.save()
    if lead:
        Lead.objects.filter(pk=lead.pk).update(status=Lead.Status.ORDERED)
    record(actor=actor, action="order.created", obj=order, after=_order_snapshot(order))
    if order.usta_id:
        publish("order.created", order_id=str(order.pk))
    return order


def _order_snapshot(order: SalesOrder) -> dict:
    return {
        "number": order.number,
        "document_ref": order.document_ref,
        "status": order.status,
        "usta_id": str(order.usta_id) if order.usta_id else None,
        "total_amount": order.total_amount,
        "eligible_amount": order.eligible_amount,
        "paid_amount": order.paid_amount,
    }


def _lock_order(order_id: UUID) -> SalesOrder:
    order = (
        SalesOrder.objects.select_for_update(of=("self",))
        .select_related("client", "usta__user")
        .filter(pk=order_id)
        .first()
    )
    if order is None:
        raise _not_found()
    return order


@transaction.atomic
def update_order(*, actor, order_id: UUID, changes: dict) -> SalesOrder:
    order = _lock_order(order_id)
    if order.status not in OPEN_STATUSES:
        raise AppError("order_closed", "Yopilgan zakazni o'zgartirib bo'lmaydi")
    before = _order_snapshot(order)
    items = changes.pop("items", None)
    for field, value in changes.items():
        setattr(order, field, value)
    if items is not None:
        _set_items(order, items)
    _recalculate(order)
    order.save()
    record(
        actor=actor,
        action="order.updated",
        obj=order,
        before=before,
        after=_order_snapshot(order),
    )
    return order


@transaction.atomic
def add_payment(
    *, actor, order_id: UUID, amount: int, method: str, paid_at: datetime | None
) -> SalesOrder:
    order = _lock_order(order_id)
    if order.status in (Order.CANCELLED, Order.RETURNED):
        raise AppError("order_closed", "Bu zakazga to'lov qabul qilinmaydi")
    left = order.total_amount - order.returned_amount - order.paid_amount
    if amount > left:
        raise AppError("overpayment", f"To'lov qolgan summadan katta. Qolgan: {max(left, 0)}")
    payment = OrderPayment.objects.create(
        order=order,
        amount=amount,
        method=method,
        paid_at=paid_at or timezone.now(),
        created_by=actor,
    )
    order.paid_amount += amount
    order.save(update_fields=["paid_amount", "updated_at"])
    after = {"order": order.number, "amount": amount, "method": method}
    record(actor=actor, action="order.payment_added", obj=payment, after=after)
    _accrue_if_ready(order)
    return order


@transaction.atomic
def transition_order(*, actor, order_id: UUID, status: str, reason: str = "") -> SalesOrder:
    order = _lock_order(order_id)
    if status not in TRANSITIONS.get(order.status, set()):
        raise AppError("invalid_transition", f"{order.status} dan {status} ga o'tib bo'lmaydi")
    before = {"status": order.status}
    order.status = status
    if status == Order.COMPLETED:
        order.completed_at = timezone.now()
    order.save(update_fields=["status", "completed_at", "updated_at"])
    if status == Order.COMPLETED and order.lead_id:
        Lead.objects.filter(pk=order.lead_id).update(status=Lead.Status.COMPLETED)
    record(
        actor=actor,
        action="order.status_changed",
        obj=order,
        before=before,
        after={"status": status, "reason": reason},
    )
    _accrue_if_ready(order)
    return order


# --- Cashback boshlanishi -----------------------------------------------------------------


def _returned_by_item(order: SalesOrder, statuses) -> dict[UUID, int]:
    returned: dict[UUID, int] = defaultdict(int)
    for items in order.returns.filter(status__in=statuses).values_list("items", flat=True):
        for item in items:
            returned[UUID(item["order_item_id"])] += item["amount"]
    return returned


def _remaining_by_item(order: SalesOrder) -> dict[UUID, int]:
    returned = _returned_by_item(order, [OrderReturn.Status.APPROVED])
    return {item.pk: item.amount - returned[item.pk] for item in order.items.all()}


def _accrue_if_ready(order: SalesOrder) -> None:
    """Bajarilgan va to'liq to'langan bo'lsa, tartibidan qat'i nazar bitta cashback (docs 3.6)."""
    if order.status != Order.COMPLETED or order.usta_id is None:
        return
    if order.paid_amount < order.total_amount - order.returned_amount:
        return
    if hasattr(order, "cashback"):
        return
    remaining = _remaining_by_item(order)
    if not any(remaining.values()):
        return
    same_phone = order.client.phone == order.usta.user.phone
    loyalty.accrue_order(order, remaining=remaining, reasons=["same_phone"] if same_phone else [])


# --- Qaytarish ----------------------------------------------------------------------------


@transaction.atomic
def request_return(
    *, actor, order_id: UUID, items: list[dict], reason: str, document_ref: str
) -> OrderReturn:
    order = _lock_order(order_id)
    if order.status != Order.COMPLETED:
        raise AppError("order_not_completed", "Faqat bajarilgan zakaz qaytariladi")
    amounts = dict(order.items.values_list("pk", "amount"))
    # Ko'rib chiqilayotgan so'rovlar ham hisobga olinadi: ikkitasi birga summadan oshmasin
    used = _returned_by_item(order, [OrderReturn.Status.REQUESTED, OrderReturn.Status.APPROVED])
    for item in items:
        item_id = item["order_item_id"]
        if item_id not in amounts:
            raise AppError("item_not_found", "Zakaz qatori topilmadi", 404)
        used[item_id] += item["amount"]
        if used[item_id] > amounts[item_id]:
            raise AppError("return_too_large", "Qaytarish summasi qator summasidan katta")
    order_return = OrderReturn.objects.create(
        order=order,
        items=[{"order_item_id": str(i["order_item_id"]), "amount": i["amount"]} for i in items],
        amount=sum(item["amount"] for item in items),
        reason=reason,
        document_ref=document_ref,
        requested_by=actor,
    )
    after = {"order": order.number, "amount": order_return.amount, "reason": reason}
    record(actor=actor, action="return.requested", obj=order_return, after=after)
    return order_return


def _lock_return(return_id: UUID) -> tuple[SalesOrder, OrderReturn]:
    order_id = OrderReturn.objects.filter(pk=return_id).values_list("order_id", flat=True).first()
    if order_id is None:
        raise _not_found()
    order = _lock_order(order_id)
    order_return = OrderReturn.objects.select_for_update().get(pk=return_id)
    if order_return.status != OrderReturn.Status.REQUESTED:
        raise AppError("invalid_status", "Bu so'rov allaqachon ko'rib chiqilgan")
    return order, order_return


@transaction.atomic
def approve_return(*, actor, return_id: UUID) -> OrderReturn:
    order, order_return = _lock_return(return_id)
    order_return.status = OrderReturn.Status.APPROVED
    order_return.handled_by = actor
    order_return.save()

    remaining = _remaining_by_item(order)
    order.returned_amount += order_return.amount
    if not any(remaining.values()):
        order.status = Order.RETURNED
    order.save(update_fields=["returned_amount", "status", "updated_at"])
    after = {"order": order.number, "amount": order_return.amount}
    record(actor=actor, action="return.approved", obj=order_return, after=after)

    if hasattr(order, "cashback"):
        loyalty.apply_return(
            accrual_id=order.cashback.pk,
            return_id=order_return.pk,
            remaining=remaining,
            reason=order_return.reason,
            actor=actor,
        )
    else:
        # Qolgan qismi allaqachon to'langan bo'lishi mumkin
        _accrue_if_ready(order)
    return order_return


@transaction.atomic
def reject_return(*, actor, return_id: UUID, reason: str) -> OrderReturn:
    _, order_return = _lock_return(return_id)
    order_return.status = OrderReturn.Status.REJECTED
    order_return.handled_by = actor
    order_return.reject_reason = reason
    order_return.save()
    record(actor=actor, action="return.rejected", obj=order_return, after={"reason": reason})
    return order_return


# --- Statistika ---------------------------------------------------------------------------


def top_ustas(since: datetime, until: datetime | None = None, limit: int | None = 5) -> list[dict]:
    """Davr ichida bajarilgan zakazlar bo'yicha."""
    orders = SalesOrder.objects.filter(
        status=Order.COMPLETED, completed_at__gte=since, usta__isnull=False
    )
    if until:
        orders = orders.filter(completed_at__lt=until)
    rows = list(
        orders.values("usta_id")
        .annotate(orders_count=Count("pk"), sales_amount=Sum(NET_AMOUNT))
        .order_by("-sales_amount")[:limit]
    )
    ustas = Usta.objects.select_related("level").in_bulk([row["usta_id"] for row in rows])
    return [
        row
        | {
            "name": str(ustas[row["usta_id"]]),
            "region": ustas[row["usta_id"]].region,
            "level": ustas[row["usta_id"]].level.name,
        }
        for row in rows
    ]
