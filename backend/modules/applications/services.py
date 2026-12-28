import json
from datetime import timedelta
from uuid import UUID

from django.db import IntegrityError, transaction
from django.utils import timezone

from modules.audit.services import record
from modules.catalog.services import check_public_media, save_public_media
from modules.core import crypto, ratelimit
from modules.core.errors import AppError
from modules.core.request import client_ip
from modules.core.services import get_setting
from modules.crm.models import Usta
from modules.crm.services import create_usta
from modules.identity.models import User
from modules.identity.otp import verify_code
from modules.notifications.services import publish
from modules.promo.services import grant_new_usta_spins

from .models import Application

Status = Application.Status
ACTIVE = (Status.NEW, Status.IN_REVIEW)
NO_ANSWER_LIMIT = 3
MAX_MEDIA = 5


# --- Ariza qoldirish ----------------------------------------------------------------------


def submit(*, phone: str, is_spam: bool = False, **profile) -> dict:
    """Raqam tizimda bor-yo'qligi javobdan bilinmaydi (docs 3.1).

    Ro'yxatdagi raqamga ham ariza yoziladi: uni operator ko'radi va ustaga yordam beradi.
    """
    ratelimit.hit(f"apply-ip:{client_ip()}", 30, 3600, strict=False)
    ratelimit.hit(f"apply-phone:{phone}", 5, 3600, strict=False)
    application = None if is_spam else _create(phone, profile)
    body = {"id": str(application.pk if application else UUID(int=0))}
    return {"status": Status.NEW, "status_token": crypto.encrypt(json.dumps(body))}


def _create(phone: str, profile: dict) -> Application | None:
    try:
        with transaction.atomic():
            return Application.objects.create(phone=phone, consent_at=timezone.now(), **profile)
    except IntegrityError:
        return None  # shu raqamdan ochiq ariza bor, uni begona odam o'zgartira olmaydi


def _read_status_token(token: str) -> dict:
    try:
        return json.loads(crypto.decrypt(token) or "")
    except ValueError:
        raise AppError("not_found", "Topilmadi", 404) from None


@transaction.atomic
def add_media(*, token: str, file) -> None:
    """Bajarilgan ishlardan rasm yoki video.

    Shu raqamda ochiq ariza bo'lgani uchun yangisi yaratilmagan yoki fayllar soni to'lgan bo'lsa,
    fayl jimgina tashlab yuboriladi: xato qaytsa, raqam tizimda borligi bilinib qolardi (docs 3.1).
    """
    ratelimit.hit(f"apply-media-ip:{client_ip()}", 60, 3600, strict=False)
    body = _read_status_token(token)
    check_public_media(file)
    application = (
        Application.objects.select_for_update().filter(pk=body["id"], status__in=ACTIVE).first()
    )
    if application and application.media.count() < MAX_MEDIA:
        application.media.add(save_public_media(file))


def public_status(token: str) -> dict:
    """Ariza egasi ko'radigan holat. `new` va `in_review` farqlanmaydi: ikkalasi kutilmoqda."""
    body = _read_status_token(token)
    application = Application.objects.filter(pk=body["id"]).first()
    if application is None or application.status in ACTIVE:
        return {"status": Status.NEW, "reject_reason": ""}
    return {"status": application.status, "reject_reason": application.reject_reason}


def login_by_code(request_id: UUID, code: str) -> User:
    """Kod to'g'ri bo'lgach, raqam egasiga uning holati ochiq aytiladi."""
    phone = verify_code(request_id, code)
    user = User.objects.filter(phone=phone).first()
    if user is None:
        raise _not_yet_usta(phone)
    if user.role != User.Role.USTA:
        raise AppError("password_required", "Xodimlar parol bilan kiradi", 403)
    if not user.is_active:
        raise AppError("blocked", "Kabinetingiz bloklangan. IRONEX ga murojaat qiling", 403)
    return user


def _not_yet_usta(phone: str) -> AppError:
    applications = Application.objects.filter(phone=phone)
    if applications.filter(status__in=ACTIVE).update(phone_confirmed=True):
        return AppError("application_pending", "Arizangiz hali ko'rib chiqilmoqda", 403)
    last = applications.order_by("-created_at").first()
    if last and last.status == Status.REJECTED:
        message = f"Arizangiz qabul qilinmadi. Sabab: {last.get_reject_reason_display()}"
        return AppError("application_rejected", message, 403)
    return AppError("not_registered", "Bu raqam ro'yxatda yo'q. Avval ariza qoldiring", 403)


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
    """Foydalanuvchi, profil, hamyon va spin bitta tranzaksiyada (docs 3.3)."""
    application = _lock_mine(actor, application_id)
    if corrections.get("phone", application.phone) != application.phone:
        application.phone_confirmed = False  # eski raqam tasdiqlangan edi
    for field, value in corrections.items():
        setattr(application, field, value)
    if not application.region:
        raise AppError("region_required", "Usta ishlaydigan viloyatni tanlang")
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
    grant_new_usta_spins(usta.pk)
    _record(
        actor,
        "application.approved",
        application,
        Status.IN_REVIEW,
        usta_id=str(usta.pk),
        phone_confirmed=application.phone_confirmed,
    )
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
