from collections import defaultdict
from datetime import datetime
from uuid import UUID

from django.db import connection, transaction
from django.db.models import F, Prefetch, Sum
from django.utils import timezone

from modules.audit.services import record
from modules.core import ratelimit
from modules.core.db import unique_or
from modules.core.errors import AppError
from modules.core.request import client_ip
from modules.identity.models import User
from modules.identity.services import set_blocked
from modules.loyalty import services as loyalty

from .models import (
    Client,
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


def _not_found() -> AppError:
    return AppError("not_found", "Topilmadi", 404)


# --- Usta ---------------------------------------------------------------------------------


@transaction.atomic
def create_usta(*, phone: str, application_id: UUID | None = None, **profile) -> Usta:
    """Foydalanuvchi, profil va bo'sh hamyon birga yaratiladi (docs 3.3)."""
    full_name = f"{profile['first_name']} {profile['last_name']}"
    with unique_or("phone_exists", "Bu telefon bilan foydalanuvchi bor"):
        user = User.objects.create_user(phone, role=User.Role.USTA, full_name=full_name)
    usta = Usta.objects.create(
        user=user,
        application_id=application_id,
        level=loyalty.first_level(),
        **profile,
    )
    loyalty.open_wallet(usta.pk)
    return usta


def usta_queryset():
    """Ro'yxat va kabinet uchun: balans, jami va oxirgi davrda berilgan coin bilan."""
    return (
        Usta.objects.select_related("user", "level", "wallet")
        .annotate(
            coin_balance=F("wallet__balance"),
            coins_granted=loyalty.granted_expression(),
            window_coins=loyalty.window_expression(),
        )
        .order_by("-created_at")
    )


def spins_available(usta: Usta) -> int:
    # Bog'lanish orqali olinadi: crm promo ni import qilmaydi (docs 4.3)
    return usta.spin_grants.filter(used_at=None, expires_at__gt=timezone.now()).count()


def next_level(usta: Usta, window_coins: int) -> dict | None:
    level = loyalty.list_levels().filter(position__gt=usta.level.position).first()
    if level is None:
        return None
    return {
        "name": level.name,
        "min_coins": level.min_coins,
        "remaining": max(level.min_coins - window_coins, 0),
    }


@transaction.atomic
def update_usta(*, actor, usta: Usta, changes: dict) -> Usta:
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


# --- So'rovlar ----------------------------------------------------------------------------


def lead_queryset():
    """Ro'yxatlar uchun: mijoz, mahsulot turi va zakazlari (yangisi birinchi) bilan."""
    orders = SalesOrder.objects.order_by("-created_at", "-id")
    return (
        Lead.objects.select_related("client", "category")
        .prefetch_related(Prefetch("orders", orders, to_attr="recent_orders"))
        .order_by("-created_at")
    )


@transaction.atomic
def create_public_lead(*, phone: str, full_name: str, note: str, context: dict) -> Lead:
    """Saytdagi 3D konfiguratordan."""
    ratelimit.hit(f"public-lead-ip:{client_ip()}", 30, 3600, strict=False)
    ratelimit.hit(f"public-lead-phone:{phone}", 5, 3600, strict=False)
    client, _ = Client.objects.get_or_create(phone=phone, defaults={"full_name": full_name})
    return Lead.objects.create(client=client, note=note, context=context)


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


# --- Zakaz --------------------------------------------------------------------------------


def _next_number() -> str:
    with connection.cursor() as cursor:
        cursor.execute("SELECT nextval('crm_order_number_seq')")
        number = cursor.fetchone()[0]
    return f"{timezone.localdate():%Y}-{number:06d}"


def _check_usta(usta_id: UUID | None) -> None:
    if usta_id and not Usta.objects.filter(pk=usta_id).exists():
        raise AppError("usta_not_found", "Usta topilmadi", 404)


def _set_items(order: SalesOrder, items: list[dict]) -> None:
    category_model = OrderItem._meta.get_field("category").related_model
    category_ids = {item["category_id"] for item in items}
    if category_model.objects.filter(pk__in=category_ids).count() != len(category_ids):
        raise AppError("category_not_found", "Mahsulot turi topilmadi", 404)
    order.items.all().delete()
    OrderItem.objects.bulk_create(OrderItem(order=order, **item) for item in items)


def _recalculate(order: SalesOrder) -> None:
    items = order.items.aggregate(total=Sum("amount"))["total"] or 0
    order.total_amount = items + order.service_amount
    if order.paid_amount > order.total_amount:
        raise AppError("total_below_paid", "Zakaz summasi to'langan summadan kam bo'lib qoldi")


@transaction.atomic
def create_order(
    *,
    actor,
    client_id: UUID | None,
    client_phone: str | None,
    client_name: str | None,
    lead_id: UUID | None,
    usta_id: UUID | None,
    document_ref: str,
    service_amount: int,
    note: str,
    items: list[dict],
) -> SalesOrder:
    _check_usta(usta_id)
    lead = None
    if lead_id:
        lead = Lead.objects.select_related("client").filter(pk=lead_id).first()
        if lead is None:
            raise _not_found()
        client = lead.client
    elif client_id:
        client = Client.objects.filter(pk=client_id).first()
        if client is None:
            raise _not_found()
    elif client_phone and client_name:
        client, _ = Client.objects.get_or_create(
            phone=client_phone, defaults={"full_name": client_name}
        )
    else:
        raise AppError("client_required", "Mijozni tanlang yoki telefon va ismini kiriting", 422)

    if lead is None:
        # Mijozning saytdan qoldirgan so'rovi bo'lsa, zakaz unga ulanadi
        closed = [Lead.Status.ORDERED, Lead.Status.COMPLETED]
        lead = client.leads.exclude(status__in=closed).order_by("-created_at").first()

    order = SalesOrder(
        number=_next_number(),
        document_ref=document_ref,
        client=client,
        lead=lead,
        usta_id=usta_id,
        service_amount=service_amount,
        note=note,
        created_by=actor,
    )
    order.save()
    _set_items(order, items)
    _recalculate(order)
    order.save()
    if lead:
        Lead.objects.filter(pk=lead.pk).update(status=Lead.Status.ORDERED)
    record(actor=actor, action="order.created", obj=order, after=_order_snapshot(order))
    return order


def _order_snapshot(order: SalesOrder) -> dict:
    return {
        "number": order.number,
        "document_ref": order.document_ref,
        "usta": str(order.usta) if order.usta else None,
        "status": order.status,
        "total_amount": order.total_amount,
        "paid_amount": order.paid_amount,
    }


def _lock_order(order_id: UUID) -> SalesOrder:
    order = SalesOrder.objects.select_for_update().filter(pk=order_id).first()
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
    _check_usta(changes.get("usta_id"))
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
    _sync_coins(actor, order)
    after = {"order": order.number, "amount": amount, "method": method}
    record(actor=actor, action="order.payment_added", obj=payment, after=after)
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
    _sync_coins(actor, order)
    record(
        actor=actor,
        action="order.status_changed",
        obj=order,
        before=before,
        after={"status": status, "reason": reason},
    )
    return order


# --- Zakaz uchun coin (docs 2.5) ------------------------------------------------------------


def _coins_from(amount: int, bps: int) -> int:
    return amount * bps // 10_000


def expected_coins(order: SalesOrder) -> int:
    """Hozirgi foiz bo'yicha, `items__category` bilan olingan zakaz uchun."""
    return sum(_coins_from(item.amount, item.category.cashback_bps) for item in order.items.all())


def _sync_coins(actor, order: SalesOrder) -> None:
    """Bajarilgan va to'liq to'langan zakaz uchun coin beradi, tovar qaytsa kamaytiradi.

    Zakaz qulflangan holda chaqiriladi. Necha marta chaqirilsa ham natija bir xil: ustada turgan
    coin `coin_amount` da, faqat ayirma yoziladi.
    """
    if order.usta_id is None:
        return
    if order.coin_amount is None:
        is_paid = order.paid_amount >= order.total_amount - order.returned_amount
        if order.status != Order.COMPLETED or not is_paid:
            return
        for item in order.items.select_related("category"):
            item.coin_bps = item.category.cashback_bps
            item.save(update_fields=["coin_bps"])

    returned = _returned_by_item(order, [OrderReturn.Status.APPROVED])
    due = sum(
        _coins_from(item.amount - returned[item.pk], item.coin_bps) for item in order.items.all()
    )
    given = order.coin_amount or 0
    change = due - given
    if change < 0:
        # Balans manfiy bo'lmaydi: usta sarflab bo'lgan coin qaytmaydi
        change = -min(-change, max(loyalty.lock_wallet(order.usta_id).balance, 0))
    if change:
        reason = f"Zakaz {order.number}" + (", tovar qaytarildi" if change < 0 else "")
        loyalty.grant_coins(actor=actor, usta_id=order.usta_id, amount=change, reason=reason)
    order.coin_amount = given + change
    order.save(update_fields=["coin_amount", "updated_at"])


# --- Qaytarish ----------------------------------------------------------------------------


def _returned_by_item(order: SalesOrder, statuses) -> dict[UUID, int]:
    returned: dict[UUID, int] = defaultdict(int)
    for items in order.returns.filter(status__in=statuses).values_list("items", flat=True):
        for item in items:
            returned[UUID(item["order_item_id"])] += item["amount"]
    return returned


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
    """Savdo summasini kamaytiradi. Zakaz uchun berilgan coin ham mos kamayadi."""
    order, order_return = _lock_return(return_id)
    order_return.status = OrderReturn.Status.APPROVED
    order_return.handled_by = actor
    order_return.save()

    order.returned_amount += order_return.amount
    if order.returned_amount >= order.total_amount - order.service_amount:
        order.status = Order.RETURNED
    order.save(update_fields=["returned_amount", "status", "updated_at"])
    _sync_coins(actor, order)
    after = {"order": order.number, "amount": order_return.amount}
    record(actor=actor, action="return.approved", obj=order_return, after=after)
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


def top_ustas(since: datetime, until: datetime | None = None, limit: int = 5) -> list[dict]:
    """Davr ichida korxonadan eng ko'p coin olganlar."""
    ustas = (
        Usta.objects.select_related("level")
        .annotate(coins=loyalty.granted_expression(since, until))
        .filter(coins__gt=0)
        .order_by("-coins", "id")[:limit]
    )
    return [
        {
            "usta_id": usta.pk,
            "name": str(usta),
            "region": usta.region,
            "level": usta.level.name,
            "coins": usta.coins,
        }
        for usta in ustas
    ]
