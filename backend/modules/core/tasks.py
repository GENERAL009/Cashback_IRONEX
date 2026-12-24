from datetime import timedelta

from celery import shared_task
from django.contrib.sessions.models import Session
from django.utils import timezone

from .models import IdempotencyRecord


@shared_task
def cleanup() -> None:
    """Endi kerak bo'lmaydigan texnik yozuvlar."""
    now = timezone.now()
    IdempotencyRecord.objects.filter(created_at__lt=now - timedelta(days=30)).delete()
    Session.objects.filter(expire_date__lt=now).delete()
