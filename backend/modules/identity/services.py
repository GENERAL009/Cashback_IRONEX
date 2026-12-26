from django.contrib.auth import authenticate
from django.core.cache import cache
from django.db import transaction

from modules.audit.services import record
from modules.core import crypto, ratelimit
from modules.core.db import unique_or
from modules.core.errors import AppError
from modules.core.request import client_ip

from . import totp
from .models import User

TOTP_SETUP_TTL = 10 * 60


# --- Kirish: parol va TOTP ----------------------------------------------------------------


def password_login(request, phone: str, password: str, totp_code: str | None) -> User:
    limit_key = f"login:{phone}"
    ratelimit.hit(f"login-ip:{client_ip()}", 50, 900)
    ratelimit.hit(limit_key, 10, 900)
    user = authenticate(request, phone=phone, password=password)
    if user is None:
        raise AppError("invalid_credentials", "Telefon yoki parol noto'g'ri", 401)
    if user.totp_secret:
        if not totp_code:
            raise AppError("totp_required", "Autentifikator ilovasidagi kodni kiriting", 401)
        _check_totp(user, crypto.decrypt(user.totp_secret), totp_code)
    ratelimit.reset(limit_key)
    return user


def _check_totp(user: User, secret: str | None, code: str) -> None:
    step = totp.matching_step(secret, code) if secret else None
    # cache.add: bitta kod faqat bir marta ishlaydi
    if step is None or not cache.add(f"totp-used:{user.pk}:{step}", 1, 5 * totp.STEP):
        raise AppError("invalid_totp", "Autentifikator kodi noto'g'ri", 401)


def start_totp_setup(user: User) -> dict[str, str]:
    if user.totp_secret:
        raise AppError("totp_already_enabled", "Autentifikator allaqachon ulangan")
    secret = totp.new_secret()
    cache.set(f"totp-setup:{user.pk}", crypto.encrypt(secret), TOTP_SETUP_TTL)
    return {"secret": secret, "otpauth_url": totp.otpauth_url(secret, user.phone)}


@transaction.atomic
def confirm_totp_setup(user: User, code: str) -> User:
    ratelimit.hit(f"totp-setup:{user.pk}", 10, 600)
    encrypted = cache.get(f"totp-setup:{user.pk}")
    if not encrypted:
        raise AppError("totp_setup_expired", "Muddat tugadi, qaytadan boshlang")
    _check_totp(user, crypto.decrypt(encrypted), code)
    user.totp_secret = encrypted
    user.save(update_fields=["totp_secret", "updated_at"])
    record(actor=user, action="user.totp_enabled", obj=user)
    cache.delete(f"totp-setup:{user.pk}")
    return user


def change_password(user: User, old: str, new: str) -> User:
    ratelimit.hit(f"password:{user.pk}", 5, 900)
    if not user.check_password(old):
        raise AppError("invalid_credentials", "Joriy parol noto'g'ri", 401)
    with transaction.atomic():
        user.set_password(new)
        user.save(update_fields=["password", "updated_at"])
        record(actor=user, action="user.password_changed", obj=user)
    return user


# --- Xodimlarni boshqarish ----------------------------------------------------------------


def _snapshot(user: User) -> dict:
    return {"full_name": user.full_name, "role": user.role, "status": user.status}


@transaction.atomic
def create_staff(*, actor: User, phone: str, full_name: str, role: str, password: str) -> User:
    with unique_or("phone_exists", "Bu telefon tizimda bor"):
        user = User.objects.create_user(phone, password, role=role, full_name=full_name)
    record(actor=actor, action="user.created", obj=user, after=_snapshot(user))
    return user


@transaction.atomic
def update_staff(*, actor: User, user: User, changes: dict) -> User:
    # O'zini bloklay olmaydi: shu bilan tizimda doim kamida bitta faol admin qoladi
    if user.pk == actor.pk and {"role", "status"} & changes.keys():
        raise AppError("cannot_change_self", "O'z rolingiz yoki holatingizni o'zgartira olmaysiz")
    before = _snapshot(user)
    password = changes.pop("password", None)
    for field, value in changes.items():
        setattr(user, field, value)
    if password:
        user.set_password(password)
    user.save()
    after = _snapshot(user) | ({"password": "yangilandi"} if password else {})
    record(actor=actor, action="user.updated", obj=user, before=before, after=after)
    return user


@transaction.atomic
def reset_totp(*, actor: User, user: User) -> User:
    user.totp_secret = ""
    user.save(update_fields=["totp_secret", "updated_at"])
    record(actor=actor, action="user.totp_reset", obj=user)
    return user


@transaction.atomic
def set_blocked(*, actor: User, user: User, blocked: bool, reason: str) -> User:
    before = _snapshot(user)
    user.status = User.Status.BLOCKED if blocked else User.Status.ACTIVE
    user.save(update_fields=["status", "updated_at"])
    after = _snapshot(user) | {"reason": reason}
    action = "user.blocked" if blocked else "user.unblocked"
    record(actor=actor, action=action, obj=user, before=before, after=after)
    return user
