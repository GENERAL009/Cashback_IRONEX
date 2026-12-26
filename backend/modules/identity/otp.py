"""Usta kirishi: SMS kod, SMS kelmasa Telegram bot (docs 3.4)."""

import secrets
from datetime import datetime, timedelta
from uuid import UUID

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import connection, transaction
from django.utils import timezone

from modules.core import crypto, ratelimit
from modules.core.errors import AppError
from modules.core.phone import normalize_phone
from modules.core.request import client_ip
from modules.core.services import get_bot_username, get_setting
from modules.notifications import sms
from modules.notifications.models import SmsMessage

from .models import LoginCode

LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ"  # O va I yo'q: 0 va 1 bilan adashtirmaslik uchun
CODE_TTL = timedelta(seconds=180)
RESEND_AFTER = timedelta(seconds=60)
TELEGRAM_AFTER = 120  # soniya: SMS shuncha vaqtda kelmasa, sayt botni taklif qiladi
TELEGRAM_WINDOW = timedelta(minutes=15)
HOUR = timedelta(hours=1)
ATTEMPTS = 5
PHONE_HOURLY = 5
IP_HOURLY = 20
_LOCK = 7_301_001  # pg_advisory_xact_lock uchun istalgan doimiy son


def _new_code() -> str:
    letters = "".join(secrets.choice(LETTERS) for _ in range(2))
    return f"{letters}{secrets.randbelow(1000):03d}"


def _hash(login_code: LoginCode, code: str) -> str:
    return crypto.keyed_hash(f"{login_code.pk}:{code}")


def _seconds_left(until: datetime) -> int:
    return max(0, int((until - timezone.now()).total_seconds()))


def _too_many(until: datetime) -> AppError:
    message = "Juda ko'p urinish. Birozdan keyin qayta urinib ko'ring"
    return AppError("too_many_requests", message, 429, retry_after=_seconds_left(until) + 1)


def _check_limits(phone: str) -> None:
    now = timezone.now()
    recent = LoginCode.objects.filter(created_at__gt=now - HOUR).order_by("-created_at")
    by_phone = list(recent.filter(phone=phone).values_list("created_at", flat=True))
    if by_phone and by_phone[0] > now - RESEND_AFTER:
        raise _too_many(by_phone[0] + RESEND_AFTER)
    by_ip = list(recent.filter(ip=client_ip()).values_list("created_at", flat=True))
    for sent, limit in ((by_phone, PHONE_HOURLY), (by_ip, IP_HOURLY)):
        if len(sent) >= limit:
            raise _too_many(sent[limit - 1] + HOUR)


@transaction.atomic
def request_code(phone: str) -> dict:
    """Javobdan raqam ro'yxatda bor-yo'qligi bilinmaydi: kod har qanday raqamga boradi."""
    with connection.cursor() as cursor:
        # Bir vaqtda kelgan so'rovlar limitni chetlab o'tmasin
        cursor.execute("SELECT pg_advisory_xact_lock(%s)", [_LOCK])
    _check_limits(phone)

    by_sms = sms.is_online() and sms.sent_today() < get_setting("sms_daily_limit")
    username = get_bot_username()
    # Hech qaysi yo'l sozlanmagan lokal muhitda ham kirib ko'rish uchun
    show_code = settings.DEBUG and not settings.GATEWAY_KEY and not username
    if not by_sms and not username and not show_code:
        raise AppError("gateway_offline", "Hozir kod yuborib bo'lmayapti. Keyinroq urining", 503)

    _open(phone).update(closed_at=timezone.now())
    sms.cancel(phone)
    code = _new_code()
    login_code = LoginCode(phone=phone, ip=client_ip(), expires_at=timezone.now() + CODE_TTL)
    login_code.code_hash = _hash(login_code, code)
    if by_sms:
        text = get_setting("sms_text").format(code=code)
        login_code.sms = sms.enqueue(phone=phone, text=text, expires_at=login_code.expires_at)
    login_code.save()
    return {
        "request_id": login_code.pk,
        "sms_status": _sms_status(login_code),
        "expires_in": int(CODE_TTL.total_seconds()),
        "resend_in": int(RESEND_AFTER.total_seconds()),
        "telegram_url": f"https://t.me/{username}?start=kirish" if username else None,
        "telegram_in": TELEGRAM_AFTER if by_sms else 0,
        "dev_code": code if show_code else None,
    }


def _open(phone: str):
    return LoginCode.objects.filter(phone=phone, closed_at=None)


def _sms_status(login_code: LoginCode) -> str:
    message = login_code.sms
    if message is None:
        return SmsMessage.Status.FAILED
    if message.status == SmsMessage.Status.QUEUED and message.expires_at <= timezone.now():
        return SmsMessage.Status.EXPIRED
    return message.status


def code_status(request_id: UUID) -> dict:
    login_code = LoginCode.objects.select_related("sms").filter(pk=request_id).first()
    if login_code is None:
        raise AppError("not_found", "Topilmadi", 404)
    return {
        "sms_status": _sms_status(login_code),
        "expires_in": 0 if login_code.closed_at else _seconds_left(login_code.expires_at),
        "telegram_sent": login_code.telegram_at is not None,
    }


def verify_code(request_id: UUID, code: str) -> str:
    """Kod to'g'ri bo'lsa, tasdiqlangan raqamni qaytaradi. Kod bir marta ishlaydi."""
    ratelimit.hit(f"otp-verify-ip:{client_ip()}", 60, 600)
    with transaction.atomic():
        login_code = LoginCode.objects.select_for_update().filter(pk=request_id).first()
        if login_code is None or login_code.closed_at or login_code.expires_at <= timezone.now():
            raise AppError("code_expired", "Kod eskirgan. Yangi kod so'rang", 400)
        if login_code.attempts >= ATTEMPTS:
            raise AppError("too_many_attempts", "Urinishlar tugadi. Yangi kod so'rang", 400)
        expected = _hash(login_code, code.strip().upper())
        if secrets.compare_digest(login_code.code_hash, expected):
            login_code.closed_at = timezone.now()
            login_code.save(update_fields=["closed_at"])
            return login_code.phone
        login_code.attempts += 1
        login_code.save(update_fields=["attempts"])
    # Tranzaksiyadan tashqarida: xato urinish soni bekor bo'lib ketmasin
    left = ATTEMPTS - login_code.attempts
    if left == 0:
        raise AppError("too_many_attempts", "Urinishlar tugadi. Yangi kod so'rang", 400)
    raise AppError("invalid_code", "Kod noto'g'ri", 400, attempts_left=left)


# --- Telegram bot -------------------------------------------------------------------------


@transaction.atomic
def telegram_code(contact_phone: str) -> str | None:
    """Kontakt egasiga yangi kod. Saytda shu raqam bilan kirish boshlanmagan bo'lsa, None.

    Kod chatda ko'rsatiladi va uni ustaning o'zi saytga yozadi. Sayt o'zi kirib ketmaydi: birov
    ustaga havola yuborib, uning kabinetini o'z brauzerida ochib olmasin.
    """
    try:
        phone = normalize_phone(contact_phone)
    except ValidationError:  # chet el raqami
        return None
    since = timezone.now() - TELEGRAM_WINDOW
    login_code = (
        _open(phone)
        .select_for_update()
        .filter(created_at__gt=since)
        .order_by("-created_at")
        .first()
    )
    if login_code is None:
        return None
    ratelimit.hit(f"otp-telegram:{phone}", PHONE_HOURLY, 3600)
    sms.cancel(phone)  # eski kodli SMS kechikib kelib, chalg'itmasin
    code = _new_code()
    login_code.code_hash = _hash(login_code, code)
    login_code.telegram_at = timezone.now()
    login_code.expires_at = login_code.telegram_at + CODE_TTL
    login_code.attempts = 0
    login_code.save()
    return code
