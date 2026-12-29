from django.db import models

from modules.core.models import EditableModel


class MediaAsset(EditableModel):
    class Kind(models.TextChoices):
        IMAGE = "image"
        VIDEO = "video"
        MODEL_3D = "model_3d"

    class Status(models.TextChoices):
        PROCESSING = "processing"
        READY = "ready"
        FAILED = "failed"

    kind = models.CharField(max_length=16, choices=Kind, default=Kind.IMAGE)
    file = models.FileField(upload_to="assets/%Y/%m/")
    status = models.CharField(max_length=16, choices=Status, default=Status.READY)
    meta = models.JSONField(default=dict, blank=True)


class ProductCategory(EditableModel):
    code = models.SlugField(unique=True)
    name = models.CharField(max_length=100)
    # Savdoning necha foizi ustaga coin bo'ladi (250 = 2,5%). Hisobni admin tasdiqlaydi (docs 2.4)
    cashback_bps = models.PositiveSmallIntegerField(default=0)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=models.Q(cashback_bps__lte=10_000), name="category_max_100_percent"
            )
        ]

    def __str__(self):
        return self.name


class Product(EditableModel):
    category = models.ForeignKey(ProductCategory, on_delete=models.PROTECT, related_name="products")
    name = models.CharField(max_length=200)
    image = models.ForeignKey(MediaAsset, on_delete=models.SET_NULL, null=True, blank=True)
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return self.name


class ProductVariant(EditableModel):
    """O'lchamlar va RAL kod 3D hisob uchun ham kerak: docs/07-3d-poydevor.md."""

    product = models.ForeignKey(Product, on_delete=models.PROTECT, related_name="variants")
    sku = models.CharField(max_length=64, unique=True)
    thickness_mm = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    useful_width_mm = models.PositiveIntegerField(null=True, blank=True)
    profile_height_mm = models.PositiveIntegerField(null=True, blank=True)
    ral_code = models.CharField(max_length=4, blank=True)
    price = models.BigIntegerField(null=True, blank=True)
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return self.sku
