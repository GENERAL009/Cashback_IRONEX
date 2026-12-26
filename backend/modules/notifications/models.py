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
    """Ustaning kabinetidagi xabar."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    template = models.CharField(max_length=64)
    title = models.CharField(max_length=100)
    text = models.TextField()
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        indexes = [models.Index(fields=["user", "-created_at"])]


class SmsStatus(models.TextChoices):
    QUEUED = "queued"
    PROCESSING = "processing"
    SENT = "sent"
    FAILED = "failed"
    DELIVERED = "delivered"
    EXPIRED = "expired"


class SmsMessage(EditableModel):
    """SIM kartali telefondagi OTP Sender ilovasi yuboradigan SMS (docs 6.7)."""

    Status = SmsStatus

    phone = models.CharField(max_length=13)
    # Ichida kirish kodi bor: telefonga berilgach yoki muddati o'tgach o'chiriladi
    body = models.CharField(max_length=160, blank=True)
    status = models.CharField(max_length=16, choices=Status, default=Status.QUEUED)
    error = models.CharField(max_length=255, blank=True)
    expires_at = models.DateTimeField()

    class Meta:
        indexes = [
            models.Index(
                fields=["created_at"], condition=models.Q(status="queued"), name="sms_queued_idx"
            )
        ]
