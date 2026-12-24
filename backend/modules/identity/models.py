from django.contrib.auth.base_user import AbstractBaseUser, BaseUserManager
from django.db import models

from modules.core.models import BaseModel, EditableModel
from modules.core.phone import normalize_phone, validate_phone


class UserManager(BaseUserManager):
    def create_user(self, phone, password=None, **fields):
        user = self.model(phone=normalize_phone(phone), **fields)
        user.set_password(password)  # None: parol bilan kirib bo'lmaydi (usta)
        user.save(using=self._db)
        return user


class UserStatus(models.TextChoices):
    ACTIVE = "active", "Faol"
    BLOCKED = "blocked", "Bloklangan"


class User(AbstractBaseUser, EditableModel):
    class Role(models.TextChoices):
        USTA = "usta", "Usta"
        OPERATOR = "operator", "Operator"
        ADMIN = "admin", "Admin"

    Status = UserStatus

    phone = models.CharField(max_length=13, unique=True, validators=[validate_phone])
    full_name = models.CharField(max_length=200, blank=True)
    role = models.CharField(max_length=16, choices=Role)
    status = models.CharField(max_length=16, choices=Status, default=Status.ACTIVE)
    # Shifrlangan holda: modules/core/crypto.py
    totp_secret = models.CharField(max_length=255, blank=True)

    objects = UserManager()
    USERNAME_FIELD = "phone"

    def __str__(self):
        return f"{self.role}:{self.pk}"

    @property
    def audit_label(self):
        return self.full_name or self.phone

    @property
    def totp_enabled(self):
        return bool(self.totp_secret)

    @property
    def is_active(self):
        return self.status == self.Status.ACTIVE

    # Django Admin uchun: faqat Admin roli
    @property
    def is_staff(self):
        return self.role == self.Role.ADMIN

    def has_perm(self, perm, obj=None):
        return self.is_active and self.is_staff

    def has_module_perms(self, app_label):
        return self.is_active and self.is_staff


class TelegramAccount(BaseModel):
    id = None
    telegram_id = models.BigIntegerField(primary_key=True)
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="telegram")
    username = models.CharField(max_length=64, blank=True)
    bot_blocked = models.BooleanField(default=False)


class TelegramLinkToken(BaseModel):
    """Kabinetdagi "Telegramni ulash" havolasi. Bir marta ishlaydi, bazada faqat xeshi turadi."""

    id = None
    token_hash = models.CharField(max_length=64, primary_key=True)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="telegram_link_tokens")
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(null=True, blank=True)
