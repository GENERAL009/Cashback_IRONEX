from django.conf import settings
from django.contrib.postgres.constraints import ExclusionConstraint
from django.contrib.postgres.fields import ArrayField, DateTimeRangeField, RangeOperators
from django.db import models
from django.db.models import F, Func

from modules.core.models import BaseModel, EditableModel
from modules.core.phone import validate_phone


class Usta(EditableModel):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="usta"
    )
    # OneToOne: bitta arizadan bitta usta
    application = models.OneToOneField(
        "applications.Application", on_delete=models.PROTECT, null=True, blank=True
    )
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    region = models.CharField(max_length=100)
    district = models.CharField(max_length=100, blank=True)
    experience_years = models.PositiveSmallIntegerField(default=0)
    specialties = ArrayField(models.CharField(max_length=32), default=list, blank=True)
    # Eski yozuvlardagi referal kod. Yangi ustaga berilmaydi
    referral_code = models.CharField(max_length=32, unique=True, null=True, blank=True)
    level = models.ForeignKey("loyalty.Level", on_delete=models.PROTECT, related_name="ustas")
    # Oxirgi marta bosqichi tushgan kun, keyingisi shundan sanaladi. Ko'tarilsa bo'shaydi
    level_dropped_at = models.DateField(null=True, blank=True)
    # "Sizni quvib o'tishdi" kabi reyting xabarlari
    competition_messages = models.BooleanField(default=True)
    # Eski yozuvlardagi shaxsiy foiz, endi ishlatilmaydi
    personal_rate_bps = models.PositiveIntegerField(null=True, blank=True)

    def __str__(self):
        return f"{self.first_name} {self.last_name}"


class Client(EditableModel):
    phone = models.CharField(max_length=13, unique=True, validators=[validate_phone])
    full_name = models.CharField(max_length=200)

    def __str__(self):
        return self.full_name


class ClientAttribution(BaseModel):
    """Mijozlar ustalarga biriktirilgan davrdan qolgan yozuvlar. Yangisi yaratilmaydi."""

    client = models.ForeignKey(Client, on_delete=models.PROTECT, related_name="attributions")
    usta = models.ForeignKey(Usta, on_delete=models.PROTECT, related_name="attributions")
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    reason = models.CharField(max_length=255, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, blank=True
    )

    class Meta:
        constraints = [
            ExclusionConstraint(
                name="client_attribution_no_overlap",
                expressions=[
                    ("client", RangeOperators.EQUAL),
                    (
                        Func(
                            F("starts_at"),
                            F("ends_at"),
                            function="tstzrange",
                            output_field=DateTimeRangeField(),
                        ),
                        RangeOperators.OVERLAPS,
                    ),
                ],
            )
        ]


class LeadStatus(models.TextChoices):
    NEW = "new"
    CONTACTED = "contacted"
    ORDERED = "ordered"
    # Zakazi bajarilganda o'zi qo'yiladi
    COMPLETED = "completed"
    LOST = "lost"


class LeadSource(models.TextChoices):
    CONFIGURATOR_3D = "configurator_3d"
    # Eski yozuvlar: ustalar yozdirgan mijozlar
    USTA_FORM = "usta_form"
    REFERRAL = "referral"


class Lead(EditableModel):
    """Saytdagi 3D konfiguratordan kelgan so'rov."""

    Source = LeadSource
    Status = LeadStatus

    # Faqat eski yozuvlarda
    usta = models.ForeignKey(
        Usta, on_delete=models.PROTECT, null=True, blank=True, related_name="leads"
    )
    client = models.ForeignKey(Client, on_delete=models.PROTECT, related_name="leads")
    category = models.ForeignKey(
        "catalog.ProductCategory", on_delete=models.PROTECT, null=True, blank=True
    )
    source = models.CharField(max_length=32, choices=Source, default=Source.CONFIGURATOR_3D)
    status = models.CharField(max_length=16, choices=Status, default=Status.NEW)
    note = models.TextField(blank=True)
    context = models.JSONField(default=dict, blank=True)

    def __str__(self):
        return self.client.full_name


class OrderStatus(models.TextChoices):
    DRAFT = "draft"
    CONFIRMED = "confirmed"
    IN_PRODUCTION = "in_production"
    COMPLETED = "completed"
    CANCELLED = "cancelled"
    RETURNED = "returned"


class SalesOrder(EditableModel):
    Status = OrderStatus

    number = models.CharField(max_length=32, unique=True)
    document_ref = models.CharField(max_length=64)
    client = models.ForeignKey(Client, on_delete=models.PROTECT, related_name="orders")
    # Mijozni olib kelgan usta: zakaz uchun coin shunga beriladi (docs 2.5)
    usta = models.ForeignKey(
        Usta, on_delete=models.PROTECT, null=True, blank=True, related_name="orders"
    )
    lead = models.ForeignKey(
        Lead, on_delete=models.PROTECT, null=True, blank=True, related_name="orders"
    )
    status = models.CharField(max_length=16, choices=Status, default=Status.DRAFT)
    total_amount = models.PositiveBigIntegerField(default=0)
    # Yetkazish va o'rnatish
    service_amount = models.PositiveBigIntegerField(default=0)
    paid_amount = models.PositiveBigIntegerField(default=0)
    returned_amount = models.PositiveBigIntegerField(default=0)
    # Shu zakaz uchun ustada turgan coin. Bo'sh: hali hisoblanmagan
    coin_amount = models.PositiveBigIntegerField(null=True, blank=True)
    note = models.TextField(blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)

    class Meta:
        indexes = [models.Index(fields=["status", "-created_at"])]

    def __str__(self):
        return self.number


class OrderItem(BaseModel):
    class Unit(models.TextChoices):
        M2 = "m2"
        PIECE = "dona"
        METRE = "metr"

    order = models.ForeignKey(SalesOrder, on_delete=models.CASCADE, related_name="items")
    category = models.ForeignKey("catalog.ProductCategory", on_delete=models.PROTECT)
    variant = models.ForeignKey(
        "catalog.ProductVariant", on_delete=models.PROTECT, null=True, blank=True
    )
    title = models.CharField(max_length=200)
    quantity = models.DecimalField(max_digits=12, decimal_places=3)
    unit = models.CharField(max_length=8, choices=Unit)
    amount = models.PositiveBigIntegerField()
    # Coin berilgan paytdagi mahsulot foizi: keyin foiz o'zgarsa ham qaytarish shundan hisoblanadi
    coin_bps = models.PositiveSmallIntegerField(default=0)
    # Eski yozuvlarda: qatorga cashback berilganmi
    cashback_eligible = models.BooleanField(default=True)


class OrderPayment(BaseModel):
    class Method(models.TextChoices):
        CASH = "cash"
        CARD = "card"
        TRANSFER = "transfer"

    order = models.ForeignKey(SalesOrder, on_delete=models.PROTECT, related_name="payments")
    amount = models.PositiveBigIntegerField()
    method = models.CharField(max_length=32, choices=Method)
    paid_at = models.DateTimeField()
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True)

    def __str__(self):
        return self.order.number


class ReturnStatus(models.TextChoices):
    REQUESTED = "requested"
    APPROVED = "approved"
    REJECTED = "rejected"


class OrderReturn(EditableModel):
    Status = ReturnStatus

    order = models.ForeignKey(SalesOrder, on_delete=models.PROTECT, related_name="returns")
    # [{"order_item_id": "...", "amount": 1000}]
    items = models.JSONField(default=list)
    amount = models.PositiveBigIntegerField()
    status = models.CharField(max_length=16, choices=Status, default=Status.REQUESTED)
    reason = models.CharField(max_length=255)
    document_ref = models.CharField(max_length=64, blank=True)
    reject_reason = models.CharField(max_length=255, blank=True)
    requested_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, related_name="+"
    )
    handled_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, related_name="+"
    )

    def __str__(self):
        return self.order.number
