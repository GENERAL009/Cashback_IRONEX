from django.db import models
from django.db.models import F, Q

from modules.core.models import BaseModel, EditableModel


class PromoType(models.TextChoices):
    COIN = "coin"
    SPIN = "spin"


class Promocode(EditableModel):
    Type = PromoType

    class Audience(models.TextChoices):
        ALL = "all"
        NEW = "new"

    code = models.CharField(max_length=32, unique=True)
    type = models.CharField(max_length=16, choices=Type)
    value = models.PositiveIntegerField()
    valid_from = models.DateTimeField()
    valid_to = models.DateTimeField()
    max_total = models.PositiveIntegerField()
    max_per_usta = models.PositiveIntegerField(default=1)
    used_count = models.PositiveIntegerField(default=0)
    audience = models.CharField(max_length=8, choices=Audience, default=Audience.ALL)
    is_active = models.BooleanField(default=True)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=Q(used_count__lte=F("max_total")), name="promocode_used_lte_max"
            )
        ]

    def __str__(self):
        return self.code


class PromoRedemption(EditableModel):
    promocode = models.ForeignKey(Promocode, on_delete=models.PROTECT, related_name="redemptions")
    usta = models.ForeignKey("crm.Usta", on_delete=models.PROTECT, related_name="redemptions")
    sequence = models.PositiveIntegerField()
    # Eski yozuvlarda: foiz oshiruvchi kod qaysi cashbackka ishlatilgan
    applied_accrual = models.ForeignKey(
        "loyalty.CashbackAccrual", on_delete=models.PROTECT, null=True, blank=True
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["promocode", "usta", "sequence"], name="promo_redemption_sequence"
            )
        ]


class RouletteCampaign(EditableModel):
    name = models.CharField(max_length=100)
    version = models.PositiveIntegerField(unique=True)
    new_usta_spins = models.PositiveSmallIntegerField(default=1)
    spin_ttl_days = models.PositiveSmallIntegerField(default=30)
    is_active = models.BooleanField(default=False)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["is_active"], condition=Q(is_active=True), name="one_active_campaign"
            )
        ]


class RouletteSegment(EditableModel):
    class PrizeType(models.TextChoices):
        COIN = "coin"
        SPIN = "spin"
        GIFT = "gift"

    campaign = models.ForeignKey(
        RouletteCampaign, on_delete=models.PROTECT, related_name="segments"
    )
    prize_type = models.CharField(max_length=8, choices=PrizeType)
    # Coin miqdori, spin soni yoki sovg'aning so'mdagi narxi (o'rtacha xarajat hisobi uchun)
    value = models.PositiveBigIntegerField(default=0)
    gift = models.ForeignKey("rewards.Gift", on_delete=models.PROTECT, null=True, blank=True)
    # Ehtimol bazis punktda: 4500 = 45%, g'ildirak bo'yicha jami 10000
    weight = models.PositiveIntegerField()
    # Bo'sh bo'lsa: cheksiz
    remaining = models.PositiveIntegerField(null=True, blank=True)
    position = models.PositiveSmallIntegerField()

    class Meta:
        ordering = ["position"]


class SpinGrant(BaseModel):
    class Reason(models.TextChoices):
        NEW_USTA = "new_usta"
        PROMO = "promo"
        ROULETTE = "roulette"

    usta = models.ForeignKey("crm.Usta", on_delete=models.PROTECT, related_name="spin_grants")
    reason = models.CharField(max_length=16, choices=Reason)
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        indexes = [models.Index(fields=["usta", "expires_at"])]


class SpinResult(BaseModel):
    # OneToOne: bitta huquq bilan faqat bitta aylantirish
    grant = models.OneToOneField(SpinGrant, on_delete=models.PROTECT, related_name="result")
    segment = models.ForeignKey(RouletteSegment, on_delete=models.PROTECT)
    idempotency_key = models.CharField(max_length=128, unique=True)
