from django.conf import settings
from django.contrib.postgres.fields import ArrayField
from django.db import models
from django.db.models import Q
from django.utils import timezone

from modules.core.models import BaseModel, EditableModel


class Level(EditableModel):
    """Ustaning rangi. Faqat ko'rinish: foiz, sovg'a yoki boshqa imtiyoz bermaydi (docs 2.2)."""

    name = models.CharField(max_length=50)
    position = models.PositiveSmallIntegerField(unique=True)
    # Oxirgi davrda (level_window_days) korxonadan olingan coin
    min_coins = models.PositiveBigIntegerField()
    color = models.CharField(max_length=7, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["position"]

    def __str__(self):
        return self.name


class CashbackRate(BaseModel):
    """Bosqichlar foiz bergan davrdan qolgan yozuvlar (250 = 2,5%). Yangisi yaratilmaydi."""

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


class CashbackStatus(models.TextChoices):
    NEEDS_APPROVAL = "needs_approval"
    PENDING = "pending"
    AVAILABLE = "available"
    CANCELLED = "cancelled"
    REVERSED = "reversed"


class CashbackAccrual(EditableModel):
    """Zakazdan avtomatik cashback davridan qolgan yozuvlar. Yangisi yaratilmaydi."""

    Status = CashbackStatus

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
    # Nega Admin tasdig'i kerak bo'lgan: limit, daily_limit, same_phone
    approval_reasons = ArrayField(models.CharField(max_length=32), default=list, blank=True)
    cancel_reason = models.CharField(max_length=255, blank=True)
    released_at = models.DateTimeField(null=True, blank=True)
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, blank=True
    )

    class Meta:
        indexes = [models.Index(fields=["status", "release_at"])]

    def __str__(self):
        return self.order.number


class AccrualLine(BaseModel):
    class RateSource(models.TextChoices):
        PERSONAL = "personal"
        CATEGORY = "category"
        LEVEL = "level"

    accrual = models.ForeignKey(CashbackAccrual, on_delete=models.PROTECT, related_name="lines")
    order_item = models.ForeignKey("crm.OrderItem", on_delete=models.PROTECT)
    base_amount = models.BigIntegerField()
    # Umumiy maksimum qo'llangandan keyingi nusxa: yakuniy foiz = rate_bps + promo_bps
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
    # Manfiy balans faqat eski yozuvlarda: ilgari tovar qaytarilsa, sarflangan coin ham ayirilardi
    balance = models.BigIntegerField(default=0)


class CoinKind(models.TextChoices):
    GRANT = "grant"
    PROMO = "promo"
    ROULETTE = "roulette"
    GIFT_PURCHASE = "gift_purchase"
    GIFT_REFUND = "gift_refund"
    LEADERBOARD = "leaderboard"
    ADJUSTMENT = "adjustment"
    # Eski yozuvlar: zakazdan avtomatik cashback
    CASHBACK = "cashback"
    CASHBACK_REVERSAL = "cashback_reversal"


class CoinGrant(BaseModel):
    """Admin ustaga bergan coin. Manfiy son: tuzatish.

    Bu ham jurnal: baza UPDATE va DELETE ga ruxsat bermaydi.
    """

    usta = models.ForeignKey("crm.Usta", on_delete=models.PROTECT, related_name="coin_grants")
    amount = models.BigIntegerField()
    ball = models.IntegerField(default=0)  # eski yozuvlarda
    reason = models.CharField(max_length=255)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)

    class Meta:
        indexes = [models.Index(fields=["-created_at"])]
        constraints = [
            models.CheckConstraint(condition=~Q(amount=0, ball=0), name="coin_grant_not_empty")
        ]

    def __str__(self):
        return str(self.usta)


class CoinEntry(BaseModel):
    """Hamyon jurnali. Baza UPDATE va DELETE ga ruxsat bermaydi."""

    Kind = CoinKind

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

    def __str__(self):
        return str(self.usta)


class BallEntry(BaseModel):
    """Ball berilgan davrdan qolgan jurnal. Yangisi yaratilmaydi, baza o'zgartirishga qo'ymaydi."""

    usta = models.ForeignKey("crm.Usta", on_delete=models.PROTECT, related_name="ball_entries")
    amount = models.IntegerField()
    grant = models.ForeignKey(CoinGrant, on_delete=models.PROTECT, null=True)
    # Eski yozuvlarda grant o'rnida
    accrual = models.ForeignKey(CashbackAccrual, on_delete=models.PROTECT, null=True)
    idempotency_key = models.CharField(max_length=128, unique=True)
    effective_at = models.DateTimeField()

    class Meta:
        indexes = [models.Index(fields=["effective_at", "usta"])]
        constraints = [
            models.CheckConstraint(
                condition=Q(grant__isnull=True) ^ Q(accrual__isnull=True),
                name="ball_entry_one_source",
            )
        ]
