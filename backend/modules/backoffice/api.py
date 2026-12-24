from datetime import date, datetime, timedelta
from typing import Annotated, Any
from uuid import UUID

from django.utils import timezone
from ninja import Router, Schema
from ninja.pagination import paginate
from pydantic import Field

from modules.audit.models import AuditLog
from modules.core.errors import AppError
from modules.core.services import all_settings
from modules.core.timeutils import day_start, next_month, parse_period
from modules.identity.permissions import admin_only, staff_only
from modules.leaderboard import services as leaderboard
from modules.notifications.models import OutboxEvent
from modules.notifications.services import retry_failed

from . import services

staff_router = Router(auth=staff_only)

# --- Bosh panel ---------------------------------------------------------------------------


class PendingOut(Schema):
    applications: int
    leads: int
    cashbacks: int
    gift_claims: int
    gifts_to_prepare: int
    gifts_overdue: int
    returns: int
    failed_messages: int


class MonthOut(Schema):
    sales_amount: int
    usta_sales_amount: int = Field(description="Shundan ustalar olib kelgani")
    orders_count: int
    previous_sales_amount: int
    previous_orders_count: int
    new_ustas: int
    coins_released: int


class TotalsOut(Schema):
    ustas: int
    coin_balance: int = Field(description="Ustalar hali sarflamagan coin")
    coin_pending: int


class MonthSalesOut(Schema):
    month: str
    amount: int
    usta_amount: int = Field(description="Shundan ustalar olib kelgani")
    orders: int


class TopUstaOut(Schema):
    usta_id: UUID
    name: str
    region: str
    level: str
    orders_count: int
    sales_amount: int


class DashboardOut(Schema):
    pending: PendingOut
    month: MonthOut
    totals: TotalsOut
    sales_by_month: list[MonthSalesOut] = Field(description="Oxirgi 12 oy")
    top_ustas: list[TopUstaOut] = Field(description="Joriy oyning birinchi 5 ustasi")


@staff_router.get("/dashboard", response=DashboardOut)
def dashboard(request):
    """Savdo: bajarilgan zakazlar summasi, qaytarilgan tovarsiz."""
    return services.dashboard()


# --- Statistika ---------------------------------------------------------------------------


class SalesOut(Schema):
    amount: int
    usta_amount: int
    orders: int
    average_order: int


class DaySalesOut(Schema):
    date: date
    amount: int
    orders: int


class CategorySalesOut(Schema):
    category_id: UUID
    name: str
    amount: int
    orders: int


class RegionSalesOut(Schema):
    region: str
    amount: int
    orders: int


class ApplicationStatsOut(Schema):
    total: int
    approved: int
    rejected: int
    telegram_confirmed: int


class LeadStatsOut(Schema):
    total: int
    ordered: int
    lost: int


class PromocodeStatsOut(Schema):
    code: str
    type: str
    used: int


class StatisticsOut(Schema):
    date_from: date
    date_to: date
    sales: SalesOut
    sales_by_day: list[DaySalesOut]
    sales_by_category: list[CategorySalesOut] = Field(
        description="Qator summalari, qaytarish ayirilmagan"
    )
    sales_by_region: list[RegionSalesOut]
    coins: dict[str, int] = Field(description="Coin harakati turi bo'yicha, chiqim manfiy")
    applications: ApplicationStatsOut
    leads: LeadStatsOut
    gifts_delivered: int
    spins: int
    promocodes: list[PromocodeStatsOut]
    top_ustas: list[TopUstaOut]


@staff_router.get("/statistics", response=StatisticsOut)
def statistics(request, date_from: date | None = None, date_to: date | None = None):
    """Davr bo'yicha. Sana berilmasa: oxirgi 30 kun."""
    date_to = date_to or timezone.localdate()
    date_from = date_from or date_to - timedelta(days=29)
    if not timedelta(0) <= date_to - date_from <= timedelta(days=366):
        raise AppError("invalid_period", "Davr 1 kundan 1 yilgacha bo'lsin", 422)
    return services.statistics(date_from, date_to)


class StaffRankOut(Schema):
    usta_id: UUID
    rank: int
    previous_rank: int | None
    name: str = Field(alias="full_name")
    region: str
    level: str
    level_color: str
    ball: int
    orders_count: int
    sales_amount: int


class StaffLeaderboardOut(Schema):
    period: str
    is_closed: bool
    is_awarded: bool = Field(description="Shu oy mukofotlari berilgan")
    prizes: list[int]
    items: list[StaffRankOut]


@staff_router.get("/leaderboard", response=StaffLeaderboardOut)
def staff_leaderboard(
    request, period: str | None = None, limit: Annotated[int, Field(ge=1, le=500)] = 100
):
    """`period`: 2027-01, `all` (butun davr) yoki bo'sh (joriy oy)."""
    month = None if period == "all" else parse_period(period)
    since = day_start(month) if month else None
    until = day_start(next_month(month)) if month else None
    rows = leaderboard.ranking(month)[:limit]
    return {
        "period": f"{month:%Y-%m}" if month else "all",
        "is_closed": leaderboard.is_closed(month),
        "is_awarded": leaderboard.is_awarded(month),
        "prizes": all_settings()["leaderboard_prizes"],
        "items": services.leaderboard_rows(rows, since, until),
    }


# --- Sozlamalar ---------------------------------------------------------------------------


class SettingsOut(Schema):
    max_rate_bps: int
    cashback_hold_days: int
    client_attribution_days: int
    operator_approval_limit: int
    telegram_confirm_minutes: int
    application_claim_minutes: int
    new_usta_days: int
    gift_pickup_reminder_days: int
    pickup_address: str
    pickup_hours: str
    operators_chat_id: str
    leaderboard_prizes: list[int]


class SettingsPatch(Schema):
    max_rate_bps: int = Field(None, ge=0, le=5000, description="Umumiy maksimum foiz")
    cashback_hold_days: int = Field(None, ge=0, le=90)
    client_attribution_days: int = Field(None, ge=1, le=3650)
    operator_approval_limit: int = Field(None, ge=0, le=10**12)
    telegram_confirm_minutes: int = Field(None, ge=5, le=1440)
    application_claim_minutes: int = Field(None, ge=5, le=1440)
    new_usta_days: int = Field(None, ge=1, le=365)
    gift_pickup_reminder_days: int = Field(None, ge=1, le=365)
    pickup_address: str = Field(None, max_length=200)
    pickup_hours: str = Field(None, max_length=100)
    operators_chat_id: str = Field(
        None, pattern=r"^(-?\d+)?$", description="Operatorlar Telegram guruhi ID si"
    )
    leaderboard_prizes: list[Annotated[int, Field(gt=0, le=10**10)]] = Field(
        None, max_length=3, description="1, 2 va 3-o'rin uchun coin"
    )


@staff_router.get("/settings", response=SettingsOut)
def get_settings(request):
    return all_settings()


@staff_router.patch("/settings", auth=admin_only, response=SettingsOut)
def patch_settings(request, data: SettingsPatch):
    changes = data.dict(exclude_unset=True)
    services.change_settings(actor=request.auth, changes=changes)
    return all_settings()


# --- Jurnal va xabarlar -------------------------------------------------------------------


class AuditOut(Schema):
    id: UUID
    actor_id: UUID | None
    actor_name: str | None
    action: str
    object_type: str
    object_id: str
    object_label: str = Field(description="O'qiladigan nom. Eski yozuvlarda bo'sh")
    before: Any
    after: Any
    ip: str | None
    created_at: datetime

    @staticmethod
    def resolve_actor_name(log):
        return log.actor.full_name or log.actor.phone if log.actor else None


@staff_router.get("/audit-log", auth=admin_only, response=list[AuditOut])
@paginate
def audit_log(
    request,
    actor_id: UUID | None = None,
    action: str | None = None,
    object_type: str | None = None,
    object_id: str | None = None,
):
    """`action` boshlanishi bo'yicha: `order.` barcha zakaz amallarini beradi."""
    logs = AuditLog.objects.select_related("actor").order_by("-created_at")
    if actor_id:
        logs = logs.filter(actor_id=actor_id)
    if action:
        logs = logs.filter(action__startswith=action)
    if object_type:
        logs = logs.filter(object_type=object_type)
    return logs.filter(object_id=object_id) if object_id else logs


class FailedMessageOut(Schema):
    id: UUID
    type: str
    attempts: int
    created_at: datetime


class RetryOut(Schema):
    retried: int


@staff_router.get("/messages/failed", response=list[FailedMessageOut])
@paginate
def failed_messages(request):
    """8 marta urinib yetkazib bo'lmagan xabarlar."""
    return OutboxEvent.objects.filter(status=OutboxEvent.Status.FAILED).order_by("-created_at")


@staff_router.post("/messages/failed/retry", auth=admin_only, response=RetryOut)
def retry_messages(request):
    return {"retried": retry_failed()}
