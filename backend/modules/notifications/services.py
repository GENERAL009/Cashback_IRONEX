"""Outbox: voqea yozish va uni qayta ishlovchi funksiyani ro'yxatdan o'tkazish."""

import logging
from collections.abc import Callable
from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from .models import Notification, OutboxEvent

logger = logging.getLogger(__name__)

MAX_ATTEMPTS = 8
Handler = Callable[[OutboxEvent], None]
_handlers: dict[str, Handler] = {}


def on_event(event_type: str) -> Callable[[Handler], Handler]:
    """Modul o'z voqeasini tinglaydi: `@on_event("level.reached")`."""

    def register(handler: Handler) -> Handler:
        _handlers[event_type] = handler
        return handler

    return register


def publish(event_type: str, /, **payload) -> OutboxEvent:
    """Asosiy tranzaksiya ichida chaqiriladi. Telefon raqam emas, faqat ID yuboriladi."""
    return OutboxEvent.objects.create(type=event_type, payload=payload)


def dispatch_next() -> bool:
    """Navbatdagi bitta voqeani qayta ishlaydi. Voqea qolmagan bo'lsa, False."""
    with transaction.atomic():
        event = (
            OutboxEvent.objects.select_for_update(skip_locked=True)
            .filter(status=OutboxEvent.Status.PENDING, next_attempt_at__lte=timezone.now())
            .order_by("next_attempt_at")
            .first()
        )
        if event is None:
            return False

        event.attempts += 1
        try:
            with transaction.atomic():
                _handlers[event.type](event)
            event.status = OutboxEvent.Status.SENT
        except Exception:
            logger.exception("Outbox xatosi: %s %s", event.type, event.pk)
            event.next_attempt_at = timezone.now() + timedelta(seconds=10 * 2**event.attempts)
            if event.attempts >= MAX_ATTEMPTS:
                event.status = OutboxEvent.Status.FAILED
        event.save()
        return True


def notify(user, template: str, text: str, *, title: str) -> None:
    """Kabinetdagi xabar. Matn ochiq saqlanadi, unga maxfiy kod yozilmaydi."""
    Notification.objects.create(user=user, template=template, title=title, text=text)


def inbox(user):
    """Kabinetdagi xabarlar, yangisi birinchi."""
    return Notification.objects.filter(user=user).order_by("-created_at", "-id")


def mark_all_read(user) -> None:
    inbox(user).filter(read_at=None).update(read_at=timezone.now())


def retry_failed() -> int:
    """Sababi tuzatilgach, xato bo'lib qolgan voqealarni qayta navbatga qo'yadi."""
    return OutboxEvent.objects.filter(status=OutboxEvent.Status.FAILED).update(
        status=OutboxEvent.Status.PENDING, attempts=0, next_attempt_at=timezone.now()
    )
