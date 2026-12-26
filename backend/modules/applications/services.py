import json
import secrets
from datetime import datetime, timedelta
from enum import StrEnum
from uuid import UUID

from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.utils import timezone
from redis.exceptions import RedisError

from modules.audit.services import record
from modules.catalog.services import check_public_media, save_public_media
from modules.core import crypto, ratelimit
from modules.core.errors import AppError
from modules.core.phone import normalize_phone
from modules.core.request import client_ip
from modules.core.services import get_bot_username, get_setting
from modules.crm.models import Usta
from modules.crm.services import create_usta
from modules.identity.models import User
from modules.identity.services import bot_link, is_telegram_taken, link_telegram
from modules.notifications.services import publish
from modules.promo.services import grant_new_usta_spins
from modules.rewards.services import level_gift_unlocker

from .models import Application, TelegramToken

Status = Application.Status
Verification = Application.Verification
ACTIVE = (Status.AWAITING_TELEGRAM, Status.NEW, Status.IN_REVIEW)
NO_ANSWER_LIMIT = 3
MAX_MEDIA = 5


def _confirm_minutes() -> int:
    return get_setting("telegram_confirm_minutes")


# --- Ariza qoldirish ----------------------------------------------------------------------


def _status_token(application: Application | None, initial: str) -> str:
    """Holat havolasi. Mavjud raqam uchun ham bir xil ko'rinishda, uzunligi ham bir xil."""
    body = {
        "id": str(application.pk if application else UUID(int=0)),
        "s": initial,
        "t": int(timezone.now().timestamp()),
    }
    return crypto.encrypt(json.dumps(body))


def submit(*, phone: str, channel: str, is_spam: bool = False, **profile) -> dict:
    """Raqam tizimda bor-yo'qligi javobdan bilinmaydi (docs 3.1)."""
    ratelimit.hit(f"apply-ip:{client_ip()}", 30, 3600, strict=False)
    ratelimit.hit(f"apply-phone:{phone}", 5, 3600, strict=False)

    # Bot ulanmagan bo'lsa, ariza yo'qolmasin: telefon yo'li bilan ketadi
    by_telegram = channel == Application.Channel.TELEGRAM and bool(get_bot_username())
    initial = Status.AWAITING_TELEGRAM if by_telegram else Status.NEW
    now = timezone.now()
    expires_at = now + timedelta(minutes=_confirm_minutes()) if by_telegram else None
    token = secrets.token_urlsafe(32)

    application = None
    if not is_spam:
        application = _save_application(
            phone=phone,
            channel=Application.Channel.TELEGRAM if by_telegram else Application.Channel.PHONE,
            initial=initial,
            token=token if by_telegram else None,
            expires_at=expires_at,
            profile=profile,
        )
    return {
        "status": initial,
        "status_token": _status_token(application, initial),
        "telegram_url": bot_link(token) if by_telegram else None,
        "expires_at": expires_at,
    }


@transaction.atomic
def _save_application(
    *, phone: str, channel: str, initial: str, token: str | None, expires_at, profile: dict
) -> Application | None:
    """Yangi ariza yaratsa, uni qaytaradi. Raqam band bo'lsa, None."""
    user = User.objects.filter(phone=phone).first()
    if user:
        _notify_owner(user)
        return None
    try:
        with transaction.atomic():
            application = Application.objects.create(
                phone=phone,
                channel=channel,
                status=initial,
                consent_at=timezone.now(),
                **profile,
            )
    except IntegrityError:
        # Faol ariza bor. Ma'lumotini begona odam almashtira olmaydi, lekin usta boshqa yo'lni
        # tanlashi yoki yangi bot havolasi olishi mumkin
        existing = (
            Application.objects.select_for_update().filter(phone=phone, status__in=ACTIVE).first()
        )
        if existing and token:
            _add_token(existing, token, expires_at)
        elif existing and existing.status == Status.AWAITING_TELEGRAM:
            existing.channel = Application.Channel.PHONE
            _to_new(existing)
        return None
    if token:
        _add_token(application, token, expires_at)
    else:
        publish("application.new", application_id=str(application.pk))
    return application


def _notify_owner(user: User) -> None:
    """Kuniga bir marta: begona odam birovning raqamini kiritaverib, unga xabar yog'dirmasin."""
    try:
        first_today = cache.add(f"phone-exists-notice:{user.pk}", 1, 24 * 3600)
    except RedisError:
        return  # javob boshqa raqamlarniki bilan bir xil qolishi kerak
    if first_today:
        publish("application.phone_exists", user_id=str(user.pk))


def _add_token(application: Application, token: str, expires_at: datetime) -> None:
    TelegramToken.objects.create(
        token_hash=crypto.hash_token(token), application=application, expires_at=expires_at
    )


def _to_new(application: Application) -> None:
    application.status = Status.NEW
    application.save()
    publish("application.new", application_id=str(application.pk))


def _read_status_token(token: str) -> dict:
    try:
        return json.loads(crypto.decrypt(token) or "")
    except ValueError:
        raise AppError("not_found", "Topilmadi", 404) from None


@transaction.atomic
def add_media(*, token: str, file) -> None:
    """Bajarilgan ishlardan rasm yoki video.

    Raqam band bo'lgani uchun ariza yaratilmagan yoki fayllar soni to'lgan bo'lsa, fayl jimgina
    tashlab yuboriladi: xato qaytsa, raqam tizimda borligi bilinib qolardi (docs 3.1).
    """
    ratelimit.hit(f"apply-media-ip:{client_ip()}", 60, 3600, strict=False)
    body = _read_status_token(token)
    check_public_media(file)
    application = (
        Application.objects.select_for_update().filter(pk=body["id"], status__in=ACTIVE).first()
    )
    if application and application.media.count() < MAX_MEDIA:
        application.media.add(save_public_media(file))


def public_status(token: str) -> str:
    """Ariza egasi ko'radigan holat. `new` va `in_review` farqlanmaydi: ikkalasi kutilmoqda."""
    body = _read_status_token(token)
    application = Application.objects.filter(pk=body["id"]).first()
    if application:
        status = application.status
        return Status.NEW if status == Status.IN_REVIEW else status
    created = datetime.fromtimestamp(body["t"], tz=timezone.get_current_timezone())
    expired = timezone.now() - created > timedelta(minutes=_confirm_minutes())
    return Status.NEW if expired else body["s"]


@transaction.atomic
def expire_unconfirmed() -> int:
    """30 daqiqada tasdiqlanmagan ariza telefon arizasi bo'lib Invoice ga o'tadi (T-9)."""
    since = timezone.now() - timedelta(minutes=_confirm_minutes())
    stale = Application.objects.select_for_update(skip_locked=True).filter(
        created_at__lt=since, status=Status.AWAITING_TELEGRAM
    )
    applications = [a for a in stale if not a.tokens.filter(expires_at__gt=timezone.now()).exists()]
    for application in applications:
        application.channel = Application.Channel.PHONE
        _to_new(application)
    return len(applications)


# --- Telegram bot -------------------------------------------------------------------------


class ContactResult(StrEnum):
    CONFIRMED = "confirmed"
    MISMATCH = "mismatch"
    NOT_OWN_CONTACT = "not_own_contact"
    TELEGRAM_TAKEN = "telegram_taken"
    UNKNOWN = "unknown"


def _valid_tokens():
    return TelegramToken.objects.filter(
        used_at=None, expires_at__gt=timezone.now(), application__status__in=ACTIVE
    )


def open_token(token: str, telegram_id: int) -> None:
    """/start bosilganda. Boshqa Telegram ochib qo'ygan havolani qayta ochib bo'lmaydi.

    Havola haqiqiymi yoki yo'qmi, aytilmaydi: tizimda bor raqamga ariza qoldirilganda ham havola
    beriladi, bot boshqacha javob qaytarsa, raqam borligi bilinib qolardi (docs 3.1).
    """
    cache.set(f"applying:{telegram_id}", 1, _confirm_minutes() * 60)
    _valid_tokens().filter(token_hash=crypto.hash_token(token)).filter(
        Q(telegram_id=None) | Q(telegram_id=telegram_id)
    ).update(telegram_id=telegram_id)


def _save_contact(application: Application, verification: str, telegram_id: int, phone: str):
    application.verification = verification
    application.telegram_id = telegram_id
    application.telegram_phone = f"+{phone.lstrip('+')}"[:16]
    application.channel = Application.Channel.TELEGRAM
    if application.status == Status.AWAITING_TELEGRAM:
        _to_new(application)
    else:
        application.save()


@transaction.atomic
def confirm_contact(
    *, telegram_id: int, contact_user_id: int | None, contact_phone: str
) -> ContactResult:
    # Boshqa odamning kontaktini yuborish mumkin. Maydon kelmasa ham rad etiladi (docs 3.2)
    if contact_user_id != telegram_id:
        return ContactResult.NOT_OWN_CONTACT
    active = Application.objects.select_for_update().filter(status__in=ACTIVE)
    try:
        application = active.filter(phone=normalize_phone(contact_phone)).first()
    except ValidationError:  # chet el raqami
        application = None
    if application:
        # Raqam egasi ekani isbotlandi, havola eskirgan bo'lsa ham
        if is_telegram_taken(telegram_id, application.phone):
            return ContactResult.TELEGRAM_TAKEN
        _save_contact(application, Verification.TELEGRAM_OK, telegram_id, contact_phone)
        return ContactResult.CONFIRMED

    token = (
        _valid_tokens()
        .select_for_update(of=("self",))
        .filter(telegram_id=telegram_id)
        .order_by("-created_at")
        .first()
    )
    if token:
        token.used_at = timezone.now()
        token.save(update_fields=["used_at"])
        application = active.filter(pk=token.application_id).first()
        # Tasdiqlangan arizani boshqa odam buza olmaydi
        if application and application.verification != Verification.TELEGRAM_OK:
            _save_contact(application, Verification.PHONE_MISMATCH, telegram_id, contact_phone)
    applying = token or cache.get(f"applying:{telegram_id}")
    return ContactResult.MISMATCH if applying else ContactResult.UNKNOWN


# --- Operator -----------------------------------------------------------------------------


def _lock(application_id: UUID) -> Application:
    application = Application.objects.select_for_update().filter(pk=application_id).first()
    if application is None:
        raise AppError("not_found", "Topilmadi", 404)
    return application


def _lock_mine(actor: User, application_id: UUID) -> Application:
    application = _lock(application_id)
    if application.status != Status.IN_REVIEW:
        raise AppError("invalid_status", "Avval arizani oling")
    if application.assigned_to_id != actor.pk and actor.role != User.Role.ADMIN:
        raise AppError("claimed_by_other", "Bu arizani boshqa operator ko'rmoqda")
    return application


def _record(actor, action: str, application: Application, before: str, **extra) -> None:
    record(
        actor=actor,
        action=action,
        obj=application,
        before={"status": before},
        after={"status": application.status} | extra,
    )


@transaction.atomic
def claim(*, actor: User, application_id: UUID) -> Application:
    """Ikki operator bitta ustaga qo'ng'iroq qilmasligi uchun."""
    application = _lock(application_id)
    if application.status == Status.IN_REVIEW and application.assigned_to_id == actor.pk:
        application.claimed_at = timezone.now()  # muddatni uzaytiradi
        application.save()
        return application
    if application.status == Status.IN_REVIEW:
        raise AppError("claimed_by_other", "Bu arizani boshqa operator ko'rmoqda")
    if application.status != Status.NEW:
        raise AppError("invalid_status", "Bu arizani olib bo'lmaydi")
    application.status = Status.IN_REVIEW
    application.assigned_to = actor
    application.claimed_at = timezone.now()
    application.save()
    _record(actor, "application.claimed", application, Status.NEW)
    return application


def _back_to_list(application: Application) -> None:
    application.status = Status.NEW
    application.assigned_to = None
    application.claimed_at = None
    application.save()


@transaction.atomic
def release(*, actor: User, application_id: UUID) -> Application:
    application = _lock_mine(actor, application_id)
    _back_to_list(application)
    _record(actor, "application.released", application, Status.IN_REVIEW)
    return application


@transaction.atomic
def no_answer(*, actor: User, application_id: UUID) -> Application:
    application = _lock_mine(actor, application_id)
    application.contact_attempts += 1
    _back_to_list(application)
    attempts = application.contact_attempts
    _record(actor, "application.no_answer", application, Status.IN_REVIEW, attempts=attempts)
    return application


@transaction.atomic
def approve(*, actor: User, application_id: UUID, corrections: dict) -> Usta:
    """Foydalanuvchi, profil, hamyon, referal kod va spin bitta tranzaksiyada (docs 3.3)."""
    application = _lock_mine(actor, application_id)
    for field, value in corrections.items():
        setattr(application, field, value)
    application.status = Status.APPROVED
    application.reviewed_at = timezone.now()
    application.assigned_to = actor
    application.save()

    usta = create_usta(
        phone=application.phone,
        application_id=application.pk,
        first_name=application.first_name,
        last_name=application.last_name,
        region=application.region,
        district=application.district,
        experience_years=application.experience_years,
        specialties=application.specialties,
    )
    level_gift_unlocker.unlock(usta.pk, [usta.level_id])
    grant_new_usta_spins(usta.pk)
    # Raqami mos kelmagan Telegram ulanmaydi: usta uni keyin kabinetdan o'zi ulaydi
    if application.verification == Verification.TELEGRAM_OK and "phone" not in corrections:
        link_telegram(usta.user, application.telegram_id)
    _record(actor, "application.approved", application, Status.IN_REVIEW, usta_id=str(usta.pk))
    publish("application.approved", usta_id=str(usta.pk))
    return usta


@transaction.atomic
def reject(*, actor: User, application_id: UUID, reason: str, comment: str) -> Application:
    application = _lock_mine(actor, application_id)
    if (
        reason == Application.RejectReason.UNREACHABLE
        and application.contact_attempts < NO_ANSWER_LIMIT
    ):
        raise AppError(
            "not_enough_attempts", f"Avval {NO_ANSWER_LIMIT} marta qo'ng'iroq qilib ko'ring"
        )
    application.status = Status.REJECTED
    application.reject_reason = reason
    application.reject_comment = comment
    application.reviewed_at = timezone.now()
    application.assigned_to = actor
    application.save()
    _record(
        actor, "application.rejected", application, Status.IN_REVIEW, reason=reason, comment=comment
    )
    publish("application.rejected", application_id=str(application.pk))
    return application


@transaction.atomic
def release_stale_claims() -> int:
    """15 daqiqa harakatsiz ariza ro'yxatga qaytadi."""
    since = timezone.now() - timedelta(minutes=get_setting("application_claim_minutes"))
    stale = Application.objects.select_for_update(skip_locked=True).filter(
        status=Status.IN_REVIEW, claimed_at__lt=since
    )
    for application in stale:
        _back_to_list(application)
    return len(stale)
