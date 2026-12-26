from django.conf import settings
from django.contrib.postgres.fields import ArrayField
from django.db import models
from django.db.models import Q

from modules.catalog.models import MediaAsset
from modules.core.models import BaseModel, EditableModel
from modules.core.phone import validate_phone


class ApplicationStatus(models.TextChoices):
    AWAITING_TELEGRAM = "awaiting_telegram"
    NEW = "new"
    IN_REVIEW = "in_review"
    APPROVED = "approved"
    REJECTED = "rejected"


class Application(EditableModel):
    """Usta arizasi. Interfeysda "Invoice" deb ataladi."""

    class Channel(models.TextChoices):
        TELEGRAM = "telegram"
        PHONE = "phone"

    class Verification(models.TextChoices):
        NONE = "none"
        TELEGRAM_OK = "telegram_ok"
        PHONE_MISMATCH = "phone_mismatch"

    Status = ApplicationStatus

    class RejectReason(models.TextChoices):
        NOT_USTA = "not_usta", "Usta emas"
        WRONG_DATA = "wrong_data", "Ma'lumot noto'g'ri"
        DUPLICATE = "duplicate", "Takroriy ariza"
        UNREACHABLE = "unreachable", "Aloqa yo'q"
        OTHER = "other", "Boshqa sabab"

    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    phone = models.CharField(max_length=13, validators=[validate_phone])
    region = models.CharField(max_length=100)
    # Arizada so'ralmaydi, operator qo'ng'iroqda aniqlashi mumkin
    district = models.CharField(max_length=100, blank=True)
    experience_years = models.PositiveSmallIntegerField(default=0)
    specialties = ArrayField(models.CharField(max_length=32), default=list, blank=True)
    # Ish haqidagi savollar. Bo'sh qiymat: savollar qo'shilishidan oldingi ariza
    age = models.PositiveSmallIntegerField(null=True, blank=True)
    team_size = models.PositiveSmallIntegerField(null=True, blank=True)
    monthly_objects = models.PositiveSmallIntegerField(null=True, blank=True)
    work_areas = models.CharField(max_length=255, blank=True)
    price_per_m2 = models.PositiveIntegerField(null=True, blank=True)
    warranty = models.CharField(max_length=100, blank=True)
    reference_phones = ArrayField(
        models.CharField(max_length=13, validators=[validate_phone]), default=list, blank=True
    )
    media = models.ManyToManyField(MediaAsset, blank=True, related_name="+")
    channel = models.CharField(max_length=16, choices=Channel)
    verification = models.CharField(max_length=16, choices=Verification, default=Verification.NONE)
    telegram_id = models.BigIntegerField(null=True, blank=True)
    telegram_phone = models.CharField(max_length=16, blank=True)
    status = models.CharField(max_length=20, choices=Status)
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, blank=True
    )
    claimed_at = models.DateTimeField(null=True, blank=True)
    contact_attempts = models.PositiveSmallIntegerField(default=0)
    reject_reason = models.CharField(max_length=32, choices=RejectReason, blank=True)
    reject_comment = models.CharField(max_length=255, blank=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)
    consent_at = models.DateTimeField()

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["phone"],
                condition=Q(status__in=["awaiting_telegram", "new", "in_review"]),
                name="one_active_application_per_phone",
            )
        ]
        indexes = [models.Index(fields=["status", "created_at"])]

    def __str__(self):
        return f"{self.first_name} {self.last_name}"


class TelegramToken(BaseModel):
    """Bir martalik bot havolasi. Tokenning o'zi emas, xeshi saqlanadi."""

    id = None
    token_hash = models.CharField(max_length=64, primary_key=True)
    application = models.ForeignKey(Application, on_delete=models.CASCADE, related_name="tokens")
    expires_at = models.DateTimeField()
    # Havolani ochgan odam: kontakt kelganda qaysi arizaga tegishli ekani shundan bilinadi
    telegram_id = models.BigIntegerField(null=True, blank=True, db_index=True)
    used_at = models.DateTimeField(null=True, blank=True)
