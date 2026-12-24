from django.conf import settings
from django.db import models

from modules.core.models import BaseModel


class AuditLog(BaseModel):
    """Kim nimani o'zgartirdi. Faqat qo'shiladi."""

    actor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True)
    action = models.CharField(max_length=64)
    object_type = models.CharField(max_length=64)
    object_id = models.CharField(max_length=64)
    # Yozilgan paytdagi nom: "Jasur Karimov", "2027-000007". Obyekt keyin o'chsa ham qoladi
    object_label = models.CharField(max_length=200, blank=True)
    before = models.JSONField(null=True)
    after = models.JSONField(null=True)
    ip = models.GenericIPAddressField(null=True)

    class Meta:
        indexes = [models.Index(fields=["object_type", "object_id"])]
