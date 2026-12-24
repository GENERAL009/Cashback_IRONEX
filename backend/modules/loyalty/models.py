from django.conf import settings
from django.db import models
from django.db.models import Q
from django.utils import timezone

from modules.core.models import BaseModel, EditableModel


class Level(EditableModel):
    name = models.CharField(max_length=50)
    position = models.PositiveSmallIntegerField(unique=True)
    min_ball = models.PositiveIntegerField()
    color = models.CharField(max_length=7, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["position"]

    def __str__(self):
        return self.name


class CashbackRate(BaseModel):
    """Foiz bazis punktda: 250 = 2,5%. O'zgarish yangi qator bo'lib qo'shiladi."""

    level = models.ForeignKey(Level, on_delete=models.PROTECT, related_name="rates")
    # Bo'sh bo'lsa: bosqichning asosiy foizi
    category = models.ForeignKey(
        "catalog.ProductCategory", on_delete=models.PROTECT, null=True, blank=True
    )
    rate_bps = models.PositiveIntegerField()
    valid_from = models.DateTimeField(default=timezone.now)
    valid_to = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["level", "category"],
                condition=Q(valid_to__isnull=True),
                nulls_distinct=False,
                name="one_current_rate",
            ),
            models.CheckConstraint(condition=Q(rate_bps__lte=10_000), name="rate_max_100_percent"),
        ]


class CashbackAccrual(EditableModel):
    class Status(models.TextChoices):
        NEEDS_APPROVAL = "needs_approval"
        PENDING = "pending"
        AVAILABLE = "available"
        CANCELLED = "cancelled"
        REVERSED = "reversed"

    # OneToOne: bitta zakazga faqat bitta cashback
    order = models.OneToOneField(
        "crm.SalesOrder", on_delete=models.PROTECT, related_name="cashback"
    )
    usta = models.ForeignKey("crm.Usta", on_delete=models.PROTECT, related_name="cashbacks")
    level = models.ForeignKey(Level, on_delete=models.PROTECT)
    coin_amount = models.BigIntegerField()
    ball_amount = models.IntegerField()
    status = models.CharField(max_length=16, choices=Status)
    release_at = models.DateTimeField()
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, blank=True
    )

    class Meta:
        indexes = [models.Index(fields=["status", "release_at"])]


class AccrualLine(BaseModel):
    class RateSource(models.TextChoices):
        PERSONAL = "personal"
        CATEGORY = "category"
        LEVEL = "level"

    accrual = models.ForeignKey(CashbackAccrual, on_delete=models.PROTECT, related_name="lines")
    order_item = models.ForeignKey("crm.OrderItem", on_delete=models.PROTECT)
    base_amount = models.BigIntegerField()
    rate_bps = models.PositiveIntegerField()
    rate_source = models.CharField(max_length=16, choices=RateSource)
    promo_bps = models.PositiveIntegerField(default=0)
    coin_amount = models.BigIntegerField()


class Wallet(EditableModel):
    """Balansni faqat loyalty.services.post_coins o'zgartiradi."""

    id = None
    usta = models.OneToOneField(
        "crm.Usta", on_delete=models.PROTECT, primary_key=True, related_name="wallet"
    )
    # Qaytarishdan keyin manfiy bo'lishi mumkin: docs 2.7
    balance = models.BigIntegerField(default=0)


class CoinEntry(BaseModel):
    """Hamyon jurnali. Baza UPDATE va DELETE ga ruxsat bermaydi."""

    class Kind(models.TextChoices):
        CASHBACK = "cashback"
        CASHBACK_REVERSAL = "cashback_reversal"
        PROMO = "promo"
        ROULETTE = "roulette"
        GIFT_PURCHASE = "gift_purchase"
        GIFT_REFUND = "gift_refund"
        ADJUSTMENT = "adjustment"

    usta = models.ForeignKey("crm.Usta", on_delete=models.PROTECT, related_name="coin_entries")
    amount = models.BigIntegerField()
    kind = models.CharField(max_length=32, choices=Kind)
    ref_type = models.CharField(max_length=64, blank=True)
    ref_id = models.UUIDField(null=True, blank=True)
    idempotency_key = models.CharField(max_length=128, unique=True)
    balance_after = models.BigIntegerField()
    comment = models.CharField(max_length=255, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, blank=True
    )

    class Meta:
        indexes = [models.Index(fields=["usta", "-created_at"])]


class BallEntry(BaseModel):
    """Ball jurnali. Baza UPDATE va DELETE ga ruxsat bermaydi."""

    usta = models.ForeignKey("crm.Usta", on_delete=models.PROTECT, related_name="ball_entries")
    amount = models.IntegerField()
    accrual = models.ForeignKey(CashbackAccrual, on_delete=models.PROTECT)
    idempotency_key = models.CharField(max_length=128, unique=True)
    effective_at = models.DateTimeField()

    class Meta:
        indexes = [models.Index(fields=["effective_at", "usta"])]
