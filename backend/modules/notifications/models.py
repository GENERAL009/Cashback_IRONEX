from django.conf import settings
from django.db import models
from django.utils import timezone

from modules.core.models import BaseModel, EditableModel


class OutboxEvent(BaseModel):
    """Asosiy o'zgarish bilan birga yoziladigan, keyin yuboriladigan voqea."""

    class Status(models.TextChoices):
        PENDING = "pending"
        SENT = "sent"
        FAILED = "failed"

    type = models.CharField(max_length=64)
    payload = models.JSONField(default=dict)
    status = models.CharField(max_length=16, choices=Status, default=Status.PENDING)
    attempts = models.PositiveSmallIntegerField(default=0)
    next_attempt_at = models.DateTimeField(default=timezone.now)

    class Meta:
        indexes = [
            models.Index(
                fields=["next_attempt_at"],
                condition=models.Q(status="pending"),
                name="outbox_pending_idx",
            )
        ]


class Notification(EditableModel):
    class Channel(models.TextChoices):
        TELEGRAM = "telegram"
        SMS = "sms"
        # Telegram ulanmagan va SMS shart bo'lmagan xabar: faqat kabinetda ko'rinadi
        APP = "app"

    class Status(models.TextChoices):
        QUEUED = "queued"
        SENT = "sent"
        FAILED = "failed"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    channel = models.CharField(max_length=16, choices=Channel)
    template = models.CharField(max_length=64)
    status = models.CharField(max_length=16, choices=Status, default=Status.QUEUED)
    # Kabinetdagi xabarlar bo'limi uchun. Sarlavhasi yo'q yozuv u yerda ko'rinmaydi
    title = models.CharField(max_length=100, blank=True)
    text = models.TextField(blank=True)
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        indexes = [models.Index(fields=["user", "-created_at"])]
