"""SMS navbati. SMS ni server emas, SIM kartali telefondagi OTP Sender yuboradi (docs 6.7)."""

import time
import uuid
from datetime import datetime, timedelta
from uuid import UUID

from django.core.cache import cache
from django.db import transaction
from django.utils import timezone

from .models import SmsMessage

Status = SmsMessage.Status
BATCH_SIZE = 10
POLL_SECONDS = 25
ONLINE_SECONDS = 60
_POLL_KEY = "sms-gateway-poll"
# Holat faqat o'ngga siljiydi: delivered dan keyin kelgan sent e'tiborga olinmaydi
_ORDER = [Status.QUEUED, Status.PROCESSING, Status.SENT, Status.FAILED, Status.DELIVERED]


def is_online() -> bool:
    """Telefonning so'rovi hozir ochiq yoki oxirgisi 60 soniya ichida bo'lgan."""
    return cache.get(_POLL_KEY) is not None


def sent_today() -> int:
    since = timezone.now() - timedelta(days=1)
    return SmsMessage.objects.filter(created_at__gt=since).count()


def enqueue(*, phone: str, text: str, expires_at: datetime) -> SmsMessage:
    return SmsMessage.objects.create(phone=phone, body=text, expires_at=expires_at)


def wait_for_jobs(is_connected) -> list[dict]:
    """Long polling: vazifa bo'lmasa 25 soniyagacha kutadi.

    Telefon uzilgan bo'lsa, vazifa berilmaydi. Buni ikki yo'l bilan bilamiz: ulanish yopilgan
    yoki telefon qayta ulanib, yangi so'rov ochgan.
    """
    poll = uuid.uuid4().hex
    cache.set(_POLL_KEY, poll, ONLINE_SECONDS)
    deadline = time.monotonic() + POLL_SECONDS
    while cache.get(_POLL_KEY) == poll and is_connected():
        jobs = _take()
        if jobs or time.monotonic() >= deadline:
            cache.set(_POLL_KEY, poll, ONLINE_SECONDS)
            return jobs
        time.sleep(1)
    return []


@transaction.atomic
def _take() -> list[dict]:
    """Navbatdagilarni `processing` qiladi: bitta SMS ikki marta berilmaydi."""
    now = timezone.now()
    messages = (
        SmsMessage.objects.select_for_update(skip_locked=True)
        .filter(status=Status.QUEUED, expires_at__gt=now + timedelta(seconds=1))
        .order_by("created_at")[:BATCH_SIZE]
    )
    jobs = [
        {
            "id": message.pk,
            "phone": message.phone,
            "text": message.body,
            "expires_at": message.expires_at,
            "expires_in": int((message.expires_at - now).total_seconds()),
        }
        for message in messages
    ]
    SmsMessage.objects.filter(pk__in=[job["id"] for job in jobs]).update(
        status=Status.PROCESSING, body="", updated_at=now
    )
    return jobs


@transaction.atomic
def report(message_id: UUID, status: str, error: str) -> bool:
    """Telefon aytgan natija. Bunday SMS bo'lmasa, False."""
    message = SmsMessage.objects.select_for_update().filter(pk=message_id).first()
    if message is None:
        return False
    if message.status in _ORDER and _ORDER.index(status) > _ORDER.index(message.status):
        message.status = status
        message.error = error[:255]
        message.save(update_fields=["status", "error", "updated_at"])
    return True


def cancel(phone: str) -> None:
    """Navbatda qolgan eski kod endi kerak emas."""
    _expire(SmsMessage.objects.filter(phone=phone))


def expire_old() -> None:
    _expire(SmsMessage.objects.filter(expires_at__lte=timezone.now()))


def _expire(messages) -> None:
    messages.filter(status=Status.QUEUED).update(
        status=Status.EXPIRED, body="", updated_at=timezone.now()
    )
