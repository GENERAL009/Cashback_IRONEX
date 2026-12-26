import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import authenticate
from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.utils import timezone

from modules.audit.services import record
from modules.core import crypto, ratelimit
from modules.core.db import unique_or
from modules.core.errors import AppError
from modules.core.phone import normalize_phone
from modules.core.request import client_ip
from modules.core.services import get_bot_username

from . import totp
from .models import TelegramAccount, TelegramLinkToken, User

OTP_TTL = 5 * 60
OTP_ATTEMPTS = 5
TOTP_SETUP_TTL = 10 * 60
LINK_TTL = timedelta(minutes=30)
LOGIN_LINK_TTL = 5 * 60
LOGIN_COMMAND = "kirish"
INVALID_OTP = AppError("invalid_code", "Kod noto'g'ri yoki muddati o'tgan", 401)


# --- Usta: bir martalik kod ---------------------------------------------------------------


def request_otp(phone: str) -> str | None:
    """Raqam tizimda bor-yo'qligi javobdan ham, javob vaqtidan ham bilinmaydi.

    Foydalanuvchini qidirish va kodni yaratish worker da bajariladi. Faqat DEBUG da kod
    shu yerning o'zida yaratiladi va qaytariladi: lokal muhitda uni logdan qidirmaslik uchun.
    """
    from .tasks import send_dev_otp, send_otp

    ratelimit.hit(f"otp-ip:{client_ip()}", 60, 3600)
    ratelimit.hit(f"otp-minute:{phone}", 1, 60)
    ratelimit.hit(f"otp-hour:{phone}", 5, 3600)
    if not settings.DEBUG:
        send_otp.delay(phone)
        return None
    issued = issue_otp(phone)
    if issued is None:
        return None
    user, code = issued
    send_dev_otp.delay(str(user.pk), code)
    return code


def issue_otp(phone: str) -> tuple[User, str] | None:
    user = User.objects.filter(phone=phone, role=User.Role.USTA, status=User.Status.ACTIVE).first()
    if user is None:
        return None
    code = f"{secrets.randbelow(1_000_000):06d}"
    cache.set(f"otp:{phone}", crypto.keyed_hash(f"{phone}:{code}"), OTP_TTL)
    ratelimit.reset(f"otp-try:{phone}")
    return user, code


def verify_otp(phone: str, code: str) -> User:
    ratelimit.hit(f"otp-verify-ip:{client_ip()}", 60, 600)
    try:
        ratelimit.hit(f"otp-try:{phone}", OTP_ATTEMPTS, OTP_TTL)
    except AppError:
        cache.delete(f"otp:{phone}")
        raise
    expected = cache.get(f"otp:{phone}")
    if not expected or not secrets.compare_digest(expected, crypto.keyed_hash(f"{phone}:{code}")):
        raise INVALID_OTP
    # delete natijasi: bir kod bilan ikki parallel so'rovdan faqat bittasi kiradi
    if not cache.delete(f"otp:{phone}"):
        raise INVALID_OTP
    user = User.objects.filter(phone=phone, role=User.Role.USTA).first()
    if user is None or not user.is_active:
        raise INVALID_OTP
    return user


# --- Xodim: parol va TOTP -----------------------------------------------------------------


def staff_login(request, phone: str, password: str, totp_code: str | None) -> User:
    try:
        phone = normalize_phone(phone)
    except ValidationError:
        raise AppError("invalid_credentials", "Telefon yoki parol noto'g'ri", 401) from None
    limit_key = f"staff-login:{phone}"
    ratelimit.hit(f"staff-login-ip:{client_ip()}", 50, 900)
    ratelimit.hit(limit_key, 10, 900)

    user = authenticate(request, phone=phone, password=password)
    if user is None or user.role == User.Role.USTA:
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


# --- Usta: Telegram bot orqali kirish ------------------------------------------------------


def telegram_login_url() -> str | None:
    """Hammaga bir xil havola: ichida brauzerga bog'liq token yo'q.

    Kirish havolasini bot faqat raqam egasining o'ziga beradi va sessiya o'sha havola ochilgan
    brauzerda boshlanadi. Shuning uchun bu manzilni ustaga yuborib, uning kabinetini o'z
    brauzerida ochib bo'lmaydi.
    """
    return bot_link(LOGIN_COMMAND)


def usta_by_telegram(telegram_id: int) -> User | None:
    return User.objects.filter(telegram__telegram_id=telegram_id, role=User.Role.USTA).first()


@transaction.atomic
def usta_by_contact(
    *, telegram_id: int, contact_user_id: int | None, contact_phone: str, username: str = ""
) -> User | None:
    """Usta o'z kontaktini yuborsa, uni topadi va Telegramini ulaydi."""
    # Boshqa odamning kontaktini yuborish mumkin. Maydon kelmasa ham rad etiladi (docs 3.2)
    if contact_user_id != telegram_id:
        return None
    try:
        phone = normalize_phone(contact_phone)
    except ValidationError:  # chet el raqami
        return None
    user = User.objects.filter(phone=phone, role=User.Role.USTA).first()
    if user and user.is_active:
        # Kontakt eng kuchli dalil: bu Telegram adashib boshqa kabinetga ulangan bo'lsa, uziladi.
        # Usta yangi Telegram ochgan bo'lsa, ishlamay qolgani o'rniga shu ulanadi
        TelegramAccount.objects.filter(
            Q(telegram_id=telegram_id) & ~Q(user=user)
            | Q(user=user, bot_blocked=True) & ~Q(telegram_id=telegram_id)
        ).delete()
        link_telegram(user, telegram_id, username)
    return user


def create_login_link(user: User) -> str:
    """Bir martalik havola. Token # dan keyin turadi: server logiga va havola ko'rinishini

    yuklaydigan Telegram serveriga tushmaydi, uni faqat sahifaning o'zi o'qiydi.
    """
    token = secrets.token_urlsafe(32)
    cache.set(f"login-link:{crypto.hash_token(token)}", str(user.pk), LOGIN_LINK_TTL)
    return f"{settings.SITE_URL}/kirish/telegram#{token}"


def verify_login_link(token: str) -> User:
    ratelimit.hit(f"login-link-ip:{client_ip()}", 60, 600)
    key = f"login-link:{crypto.hash_token(token)}"
    user_id = cache.get(key)
    # delete natijasi: bitta havola bilan ikki parallel so'rovdan faqat bittasi kiradi
    if user_id and cache.delete(key):
        user = User.objects.filter(pk=user_id, role=User.Role.USTA).first()
        if user and user.is_active:
            return user
    raise AppError("invalid_link", "Havola eskirgan. Botda /kirish ni qayta bosing", 401)


# --- Telegram -----------------------------------------------------------------------------


def bot_link(token: str) -> str | None:
    username = get_bot_username()
    return f"https://t.me/{username}?start={token}" if username else None


def create_telegram_link(user: User) -> dict:
    if TelegramAccount.objects.filter(user=user).exists():
        raise AppError("telegram_already_linked", "Telegram allaqachon ulangan")
    token = secrets.token_urlsafe(32)
    url = bot_link(token)
    if url is None:
        raise AppError("telegram_unavailable", "Telegram bot hozircha ishlamayapti", 503)
    expires_at = timezone.now() + LINK_TTL
    TelegramLinkToken.objects.create(
        token_hash=crypto.hash_token(token), user=user, expires_at=expires_at
    )
    return {"telegram_url": url, "expires_at": expires_at}


@transaction.atomic
def link_by_token(token: str, telegram_id: int, username: str) -> User | None:
    """Kabinetdan olingan havola. Usta kabinetga kirgan, shuning uchun kontakt so'ralmaydi."""
    row = (
        TelegramLinkToken.objects.select_for_update()
        .filter(token_hash=crypto.hash_token(token), used_at=None, expires_at__gt=timezone.now())
        .first()
    )
    if row is None or not link_telegram(row.user, telegram_id, username):
        return None
    row.used_at = timezone.now()
    row.save(update_fields=["used_at"])
    return row.user


def link_telegram(user: User, telegram_id: int, username: str = "") -> bool:
    """Bitta Telegram faqat bitta foydalanuvchiga ulanadi. Band bo'lsa, False."""
    try:
        with transaction.atomic():
            TelegramAccount.objects.create(
                telegram_id=telegram_id, user=user, username=username or ""
            )
    except IntegrityError:
        return TelegramAccount.objects.filter(user=user, telegram_id=telegram_id).exists()
    return True


def is_telegram_taken(telegram_id: int, phone: str) -> bool:
    return (
        TelegramAccount.objects.filter(telegram_id=telegram_id).exclude(user__phone=phone).exists()
    )


def mark_bot_active(telegram_id: int) -> None:
    TelegramAccount.objects.filter(telegram_id=telegram_id, bot_blocked=True).update(
        bot_blocked=False
    )
