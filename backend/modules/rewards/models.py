from django.conf import settings
from django.db import models
from django.db.models import F, Q

from modules.core.models import BaseModel, EditableModel


class Gift(EditableModel):
    name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    image = models.ForeignKey(
        "catalog.MediaAsset", on_delete=models.SET_NULL, null=True, blank=True
    )
    # Bo'sh bo'lsa: do'konda sotilmaydi, faqat bosqich yoki ruletka sovg'asi
    coin_price = models.PositiveBigIntegerField(null=True, blank=True)
    stock = models.PositiveIntegerField(default=0)
    reserved = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    @property
    def available(self):
        return self.stock - self.reserved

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


class ClaimStatus(models.TextChoices):
    UNLOCKED = "unlocked"
    REQUESTED = "requested"
    APPROVED = "approved"
    READY = "ready"
    DELIVERED = "delivered"
    REJECTED = "rejected"
    CANCELLED = "cancelled"


class ClaimSource(models.TextChoices):
    LEVEL = "level"
    SHOP = "shop"
    ROULETTE = "roulette"


class GiftClaim(EditableModel):
    Source = ClaimSource
    Status = ClaimStatus

    usta = models.ForeignKey("crm.Usta", on_delete=models.PROTECT, related_name="gift_claims")
    gift = models.ForeignKey(Gift, on_delete=models.PROTECT)
    # Tugagan bosqich sovg'asi o'rniga berilgani. `gift` o'zgarmaydi: u bir marta berilishini
    # bazadagi cheklov shu maydon orqali kafolatlaydi
    substitute = models.ForeignKey(
        Gift, on_delete=models.PROTECT, null=True, blank=True, related_name="+"
    )
    source = models.CharField(max_length=16, choices=Source)
    source_id = models.UUIDField(null=True, blank=True)
    status = models.CharField(max_length=16, choices=Status)
    coin_spent = models.PositiveBigIntegerField(default=0)
    # Ombordan shu so'rov uchun 1 dona band qilinganmi
    is_reserved = models.BooleanField(default=False)
    # Shifrlangan: usta kodni kabinetda ko'radi, bazani o'qigan odam ko'rmaydi
    pickup_code = models.CharField(max_length=255, blank=True)
    reason = models.CharField(max_length=255, blank=True)
    handled_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, blank=True
    )
    requested_at = models.DateTimeField(null=True, blank=True)
    ready_at = models.DateTimeField(null=True, blank=True)
    delivery_photo = models.ForeignKey(
        "catalog.MediaAsset", on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    delivered_at = models.DateTimeField(null=True, blank=True)

    @property
    def actual_gift(self):
        return self.substitute or self.gift

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["usta", "gift", "source_id"],
                condition=Q(source="level"),
                name="level_gift_claimed_once",
            )
        ]
        indexes = [models.Index(fields=["status", "created_at"])]

    def __str__(self):
        return f"{self.usta}, {self.actual_gift.name}"
