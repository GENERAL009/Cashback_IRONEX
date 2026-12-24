"""Kun va oy chegaralari Toshkent vaqti bilan (docs 5.1)."""

from datetime import date, datetime, time

from django.utils import timezone

from .errors import AppError


def day_start(day: date) -> datetime:
    return timezone.make_aware(datetime.combine(day, time.min))


def month_start(day: date) -> date:
    return day.replace(day=1)


def next_month(day: date) -> date:
    return date(day.year + day.month // 12, day.month % 12 + 1, 1)


def previous_month(day: date) -> date:
    return date(day.year - (day.month == 1), (day.month - 2) % 12 + 1, 1)


def parse_period(period: str | None) -> date:
    """'2027-01' ni oyning birinchi kuniga aylantiradi. Bo'sh bo'lsa: joriy oy."""
    if not period:
        return month_start(timezone.localdate())
    try:
        return datetime.strptime(period, "%Y-%m").date()
    except ValueError:
        raise AppError("invalid_period", "Davr YYYY-MM ko'rinishida bo'lsin", 422) from None
