import uuid

from django.db import models


class BaseModel(models.Model):
    """UUIDv7 kalit va yaratilgan vaqt. O'zgarmaydigan yozuvlar shundan meros oladi."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid7, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        abstract = True


class EditableModel(BaseModel):
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class Setting(EditableModel):
    """Admin o'zgartiradigan umumiy limitlar va muddatlar."""

    key = models.CharField(max_length=64, unique=True)
    value = models.JSONField()
    version = models.PositiveIntegerField(default=1)

    def __str__(self):
        return self.key


class IdempotencyRecord(BaseModel):
    """Bajarilgan so'rov natijasi. 30 kundan keyin tozalanadi."""

    user_id = models.UUIDField()
    scope = models.CharField(max_length=64)
    key = models.CharField(max_length=100)
    payload_hash = models.CharField(max_length=64)
    response = models.JSONField(null=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["user_id", "scope", "key"], name="idempotency_once")
        ]
        indexes = [models.Index(fields=["created_at"])]
