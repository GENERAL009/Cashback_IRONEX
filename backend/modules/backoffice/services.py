"""Bosh panel, statistika va umumiy sozlamalar. Bir necha modul ma'lumotini birlashtiradi."""

from datetime import date, datetime, timedelta

from django.db import transaction
from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncDay, TruncMonth
from django.utils import timezone

from modules.applications.models import Application
from modules.audit.services import record
from modules.core.models import Setting
from modules.core.services import update_settings
from modules.core.timeutils import day_start, month_start, next_month, previous_month
from modules.crm.models import Lead, OrderItem, OrderReturn, SalesOrder, Usta
from modules.crm.services import NET_AMOUNT, top_ustas
from modules.loyalty.models import CashbackAccrual, CoinEntry, Wallet
from modules.notifications.models import OutboxEvent
from modules.promo.models import Promocode, SpinResult
from modules.rewards.models import GiftClaim
from modules.rewards.services import overdue_claims


def _completed(since: datetime, until: datetime):
    return SalesOrder.objects.filter(
        status=SalesOrder.Status.COMPLETED, completed_at__gte=since, completed_at__lt=until
    )


def _sales(since: datetime, until: datetime) -> dict:
    return _completed(since, until).aggregate(
        orders=Count("pk"),
        amount=Sum(NET_AMOUNT, default=0),
        by_ustas=Sum(NET_AMOUNT, filter=Q(usta__isnull=False), default=0),
    )


def pending_work() -> dict:
    return {
        "applications": Application.objects.filter(status=Application.Status.NEW).count(),
        "leads": Lead.objects.filter(status=Lead.Status.NEW).count(),
        "cashbacks": CashbackAccrual.objects.filter(
            status=CashbackAccrual.Status.NEEDS_APPROVAL
        ).count(),
        "gift_claims": GiftClaim.objects.filter(status=GiftClaim.Status.REQUESTED).count(),
        "gifts_to_prepare": GiftClaim.objects.filter(status=GiftClaim.Status.APPROVED).count(),
        "gifts_overdue": overdue_claims().count(),
        "returns": OrderReturn.objects.filter(status=OrderReturn.Status.REQUESTED).count(),
        "failed_messages": OutboxEvent.objects.filter(status=OutboxEvent.Status.FAILED).count(),
    }


def sales_by_month(months: int = 12) -> list[dict]:
    """Oxirgi oylar, savdosi yo'q oy ham 0 bilan qatorda bo'ladi."""
    periods = [month_start(timezone.localdate())]
    while len(periods) < months:
        periods.insert(0, previous_month(periods[0]))
    rows = (
        _completed(day_start(periods[0]), day_start(next_month(periods[-1])))
        .annotate(month=TruncMonth("completed_at"))
        .values("month")
        .annotate(
            amount=Sum(NET_AMOUNT),
            usta_amount=Sum(NET_AMOUNT, filter=Q(usta__isnull=False), default=0),
            orders=Count("pk"),
        )
    )
    found = {timezone.localtime(row.pop("month")).date(): row for row in rows}
    empty = {"amount": 0, "usta_amount": 0, "orders": 0}
    return [{"month": f"{period:%Y-%m}"} | found.get(period, empty) for period in periods]


def dashboard() -> dict:
    today = timezone.localdate()
    this_month = day_start(month_start(today))
    tomorrow = day_start(today + timedelta(days=1))
    current = _sales(this_month, tomorrow)
    previous = _sales(day_start(previous_month(today)), this_month)
    return {
        "pending": pending_work(),
        "month": {
            "sales_amount": current["amount"],
            "usta_sales_amount": current["by_ustas"],
            "orders_count": current["orders"],
            "previous_sales_amount": previous["amount"],
            "previous_orders_count": previous["orders"],
            "new_ustas": Usta.objects.filter(created_at__gte=this_month).count(),
            "coins_released": _coins(this_month, tomorrow, [CoinEntry.Kind.CASHBACK]),
        },
        "totals": {
            "ustas": Usta.objects.count(),
            "coin_balance": Wallet.objects.aggregate(total=Sum("balance", default=0))["total"],
            "coin_pending": CashbackAccrual.objects.filter(
                status=CashbackAccrual.Status.PENDING
            ).aggregate(total=Sum("coin_amount", default=0))["total"],
        },
        "sales_by_month": sales_by_month(),
        "top_ustas": top_ustas(this_month),
    }


def _coins(since: datetime, until: datetime, kinds) -> int:
    entries = CoinEntry.objects.filter(kind__in=kinds, created_at__gte=since, created_at__lt=until)
    return entries.aggregate(total=Sum("amount", default=0))["total"]


def statistics(date_from: date, date_to: date) -> dict:
    """Ikkala sana ham davrga kiradi."""
    since, until = day_start(date_from), day_start(date_to + timedelta(days=1))
    created = {"created_at__gte": since, "created_at__lt": until}
    sales = _sales(since, until)

    days = (
        _completed(since, until)
        .annotate(day=TruncDay("completed_at"))
        .values("day")
        .annotate(amount=Sum(NET_AMOUNT), orders=Count("pk"))
        .order_by("day")
    )
    categories = (
        OrderItem.objects.filter(order__in=_completed(since, until))
        .values("category_id", "category__name")
        .annotate(amount=Sum("amount"), orders=Count("order", distinct=True))
        .order_by("-amount")
    )
    regions = (
        _completed(since, until)
        .filter(usta__isnull=False)
        .values("usta__region")
        .annotate(amount=Sum(NET_AMOUNT), orders=Count("pk"))
        .order_by("-amount")
    )
    coins = (
        CoinEntry.objects.filter(**created).order_by().values("kind").annotate(total=Sum("amount"))
    )
    applications = Application.objects.filter(**created)
    leads = Lead.objects.filter(**created)
    promocodes = (
        Promocode.objects.annotate(
            used=Count(
                "redemptions",
                filter=Q(redemptions__created_at__gte=since, redemptions__created_at__lt=until),
            )
        )
        .filter(used__gt=0)
        .order_by("-used")
    )
    return {
        "date_from": date_from,
        "date_to": date_to,
        "sales": {
            "amount": sales["amount"],
            "usta_amount": sales["by_ustas"],
            "orders": sales["orders"],
            "average_order": sales["amount"] // sales["orders"] if sales["orders"] else 0,
        },
        "sales_by_day": [
            {
                "date": timezone.localtime(row["day"]).date(),
                "amount": row["amount"],
                "orders": row["orders"],
            }
            for row in days
        ],
        "sales_by_category": [
            {
                "category_id": row["category_id"],
                "name": row["category__name"],
                "amount": row["amount"],
                "orders": row["orders"],
            }
            for row in categories
        ],
        "sales_by_region": [
            {"region": row["usta__region"], "amount": row["amount"], "orders": row["orders"]}
            for row in regions
        ],
        "coins": {row["kind"]: row["total"] for row in coins},
        "applications": {
            "total": applications.count(),
            "approved": applications.filter(status=Application.Status.APPROVED).count(),
            "rejected": applications.filter(status=Application.Status.REJECTED).count(),
            "telegram_confirmed": applications.filter(
                verification=Application.Verification.TELEGRAM_OK
            ).count(),
        },
        "leads": {
            "total": leads.count(),
            "ordered": leads.filter(
                status__in=[Lead.Status.ORDERED, Lead.Status.COMPLETED]
            ).count(),
            "lost": leads.filter(status=Lead.Status.LOST).count(),
        },
        "gifts_delivered": GiftClaim.objects.filter(
            delivered_at__gte=since, delivered_at__lt=until
        ).count(),
        "spins": SpinResult.objects.filter(**created).count(),
        "promocodes": [{"code": p.code, "type": p.type, "used": p.used} for p in promocodes],
        "top_ustas": top_ustas(since, until, limit=10),
    }


def leaderboard_rows(rows: list[dict], since: datetime | None, until: datetime | None):
    """Xodim ko'radigan reyting: shu davrdagi zakaz soni va savdosi bilan."""
    start = since or datetime(2000, 1, 1, tzinfo=timezone.get_current_timezone())
    sales = {row["usta_id"]: row for row in top_ustas(start, until, limit=None)}
    empty = {"orders_count": 0, "sales_amount": 0}
    return [
        row
        | {
            "orders_count": sales.get(row["usta_id"], empty)["orders_count"],
            "sales_amount": sales.get(row["usta_id"], empty)["sales_amount"],
        }
        for row in rows
    ]


@transaction.atomic
def change_settings(*, actor, changes: dict) -> None:
    before = update_settings(changes)
    for setting in Setting.objects.filter(key__in=before):
        record(
            actor=actor,
            action="setting.updated",
            obj=setting,
            before={setting.key: before[setting.key]},
            after={setting.key: setting.value},
        )
