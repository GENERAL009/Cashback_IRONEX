from django.conf import settings
from django.db import models
from django.db.models import F, Q

from modules.core.models import BaseModel, EditableModel


class Gift(EditableModel):
    name = models.CharField(max_length=200)
    image = models.ForeignKey(
        "catalog.MediaAsset", on_delete=models.SET_NULL, null=True, blank=True
    )
    # Bo'sh bo'lsa: do'konda sotilmaydi, faqat bosqich yoki ruletka sovg'asi
    coin_price = models.PositiveBigIntegerField(null=True, blank=True)
    stock = models.PositiveIntegerField(default=0)
    reserved = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=Q(reserved__gte=0, reserved__lte=F("stock")),
                name="gift_reserved_in_stock",
            )
        ]

    def __str__(self):
        return self.name


class LevelGift(BaseModel):
    level = models.ForeignKey("loyalty.Level", on_delete=models.CASCADE, related_name="gifts")
    gift = models.ForeignKey(Gift, on_delete=models.PROTECT)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["level", "gift"], name="level_gift_once"),
        ]


class GiftClaim(EditableModel):
    class Source(models.TextChoices):
        LEVEL = "level"
        SHOP = "shop"
        ROULETTE = "roulette"

    class Status(models.TextChoices):
        UNLOCKED = "unlocked"
        REQUESTED = "requested"
        APPROVED = "approved"
        READY = "ready"
        DELIVERED = "delivered"
        REJECTED = "rejected"
        CANCELLED = "cancelled"

    usta = models.ForeignKey("crm.Usta", on_delete=models.PROTECT, related_name="gift_claims")
    gift = models.ForeignKey(Gift, on_delete=models.PROTECT)
    source = models.CharField(max_length=16, choices=Source)
    source_id = models.UUIDField(null=True, blank=True)
    status = models.CharField(max_length=16, choices=Status)
    coin_spent = models.PositiveBigIntegerField(default=0)
    pickup_code_hash = models.CharField(max_length=128, blank=True)
    handled_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, blank=True
    )
    delivered_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["usta", "gift", "source_id"],
                condition=Q(source="level"),
                name="level_gift_claimed_once",
            )
        ]
        indexes = [models.Index(fields=["status", "created_at"])]
