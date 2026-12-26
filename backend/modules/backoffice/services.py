"""Bosh panel, statistika va umumiy sozlamalar. Bir necha modul ma'lumotini birlashtiradi."""

from datetime import date, datetime, timedelta

from django.db import transaction
from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncDay, TruncMonth
from django.utils import timezone

from modules.applications.models import Application
from modules.audit.services import record
from modules.core.models import Setting
from modules.core.services import get_wallet_mismatches, update_settings
from modules.core.timeutils import day_start, month_start, next_month, previous_month
from modules.crm.models import Lead, OrderItem, OrderReturn, SalesOrder, Usta
from modules.crm.services import NET_AMOUNT, top_ustas
from modules.leaderboard.services import awards_to_confirm
from modules.loyalty.models import CoinEntry, CoinGrant, Wallet
from modules.loyalty.services import granted_entries, recalculate_levels
from modules.notifications.models import OutboxEvent
from modules.promo.models import Promocode, SpinResult
from modules.promo.services import extend_spins
from modules.rewards.models import GiftClaim
from modules.rewards.services import overdue_claims


def _completed(since: datetime, until: datetime):
    return SalesOrder.objects.filter(
        status=SalesOrder.Status.COMPLETED, completed_at__gte=since, completed_at__lt=until
    )


def _sales(since: datetime, until: datetime) -> dict:
    return _completed(since, until).aggregate(orders=Count("pk"), amount=Sum(NET_AMOUNT, default=0))


def _granted(since: datetime, until: datetime) -> int:
    return granted_entries(since, until).aggregate(total=Sum("amount", default=0))["total"]


def pending_work() -> dict:
    return {
        "applications": Application.objects.filter(status=Application.Status.NEW).count(),
        "leads": Lead.objects.filter(status=Lead.Status.NEW).count(),
        "gift_claims": GiftClaim.objects.filter(status=GiftClaim.Status.REQUESTED).count(),
        "gifts_to_prepare": GiftClaim.objects.filter(status=GiftClaim.Status.APPROVED).count(),
        "gifts_overdue": overdue_claims().count(),
        "returns": OrderReturn.objects.filter(status=OrderReturn.Status.REQUESTED).count(),
        "leaderboard_awards": awards_to_confirm(),
        "wallet_mismatches": get_wallet_mismatches(),
        "failed_messages": OutboxEvent.objects.filter(status=OutboxEvent.Status.FAILED).count(),
    }


def coins_by_month(months: int = 12) -> list[dict]:
    """Oxirgi oylarda korxona bergan coin. Bo'sh oy ham 0 bilan qatorda bo'ladi."""
    periods = [month_start(timezone.localdate())]
    while len(periods) < months:
        periods.insert(0, previous_month(periods[0]))
    entries = granted_entries(day_start(periods[0]), day_start(next_month(periods[-1])))
    rows = entries.annotate(month=TruncMonth("created_at")).values("month")
    coins = {
        timezone.localtime(row["month"]).date(): row["total"]
        for row in rows.annotate(total=Sum("amount"))
    }
    return [{"month": f"{period:%Y-%m}", "coins": coins.get(period, 0)} for period in periods]


def dashboard() -> dict:
    today = timezone.localdate()
    this_month = day_start(month_start(today))
    tomorrow = day_start(today + timedelta(days=1))
    last_month = day_start(previous_month(today))
    current = _sales(this_month, tomorrow)
    previous = _sales(last_month, this_month)
    return {
        "pending": pending_work(),
        "month": {
            "coins_given": _granted(this_month, tomorrow),
            "previous_coins_given": _granted(last_month, this_month),
            "sales_amount": current["amount"],
            "orders_count": current["orders"],
            "previous_sales_amount": previous["amount"],
            "previous_orders_count": previous["orders"],
            "new_ustas": Usta.objects.filter(created_at__gte=this_month).count(),
        },
        "totals": {
            "ustas": Usta.objects.count(),
            "coin_balance": Wallet.objects.aggregate(total=Sum("balance", default=0))["total"],
        },
        "coins_by_month": coins_by_month(),
        "top_ustas": top_ustas(this_month),
    }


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
    coins = (
        CoinEntry.objects.filter(**created).order_by().values("kind").annotate(total=Sum("amount"))
    )
    grants = CoinGrant.objects.filter(**created).aggregate(
        count=Count("pk"),
        ustas=Count("usta", distinct=True),
        coins=Sum("amount", default=0),
    )
    applications = Application.objects.filter(**created)
    leads = Lead.objects.filter(**created)
    promocodes = (
        Promocode.objects.filter(type__in=Promocode.Type.values)
        .annotate(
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
        "coin_grants": grants,
        "coins": {row["kind"]: row["total"] for row in coins},
        "applications": {
            "total": applications.count(),
            "approved": applications.filter(status=Application.Status.APPROVED).count(),
            "rejected": applications.filter(status=Application.Status.REJECTED).count(),
            "phone_confirmed": applications.filter(phone_confirmed=True).count(),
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


@transaction.atomic
def change_settings(*, actor, changes: dict) -> None:
    # O'chiq turgan vaqtini bilish uchun o'zgartirishdan oldin o'qiladi
    roulette_off = (
        Setting.objects.select_for_update().filter(key="roulette_enabled", value=False).first()
    )
    before = update_settings(changes)
    if roulette_off and changes.get("roulette_enabled"):
        extend_spins(roulette_off.updated_at)
    if "level_window_days" in before:
        recalculate_levels()
    for setting in Setting.objects.filter(key__in=before):
        record(
            actor=actor,
            action="setting.updated",
            obj=setting,
            before={setting.key: before[setting.key]},
            after={setting.key: setting.value},
        )
