from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from django.db.models import Q
from django.shortcuts import get_object_or_404
from ninja import File, Router, Schema, Status, UploadedFile
from ninja.pagination import paginate
from pydantic import Field, StringConstraints, field_validator

from modules.catalog.api import MediaOut
from modules.catalog.models import MediaAsset
from modules.core.ordering import by_choice, sort
from modules.core.schemas import Name, OptionalName, Phone
from modules.identity.permissions import staff_only

from . import services
from .models import Application

public_router = Router()
staff_router = Router(auth=staff_only)

Specialty = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=32)]

# --- Ochiq qism ---------------------------------------------------------------------------


class ApplicationIn(Schema):
    first_name: Name
    last_name: Name
    phone: Phone
    region: Name
    district: OptionalName = ""
    experience_years: int = Field(0, ge=0, le=70)
    specialties: list[Specialty] = Field([], max_length=10)
    age: int | None = Field(None, ge=16, le=80)
    team_size: int | None = Field(None, ge=1, le=500)
    monthly_objects: int | None = Field(None, ge=1, le=100)
    work_areas: str = Field("", max_length=255)
    price_per_m2: int | None = Field(None, ge=1, le=100_000_000, description="So'm")
    warranty: str = Field("", max_length=100)
    reference_phones: list[Phone] = Field(
        [], max_length=2, description="Oxirgi buyurtmachilar, ularning roziligi bilan"
    )
    consent: bool
    channel: Application.Channel
    website: str = Field(
        "", description="Bo'sh qoldiring. Yashirin maydon: uni faqat botlar to'ldiradi"
    )

    @field_validator("consent")
    @classmethod
    def consent_required(cls, value):
        if not value:
            raise ValueError("Shaxsiy ma'lumotlarni qayta ishlashga rozilik kerak")
        return value


class ApplicationCreatedOut(Schema):
    status: Application.Status
    status_token: str
    telegram_url: str | None = Field(description="Telefon yo'lida yoki bot ulanmagan bo'lsa: null")
    expires_at: datetime | None


class ApplicationStatusOut(Schema):
    status: Application.Status


@public_router.post("/applications", response=ApplicationCreatedOut)
def create_application(request, data: ApplicationIn):
    """Raqam tizimda bor bo'lsa ham javob shu ko'rinishda qaytadi."""
    fields = data.dict(exclude={"consent", "website"})
    return services.submit(is_spam=bool(data.website), **fields)


@public_router.post("/applications/{status_token}/media", response={204: None})
def add_application_media(request, status_token: str, file: File[UploadedFile]):
    """Ishlardan rasm (5 MB gacha) yoki video (50 MB gacha), har faylga bitta so'rov.

    Bitta arizaga 5 ta fayl saqlanadi, ortiqchasi xatosiz tashlab yuboriladi.
    """
    services.add_media(token=status_token, file=file)
    return Status(204, None)


@public_router.get("/applications/{status_token}", response=ApplicationStatusOut)
def application_status(request, status_token: str):
    """awaiting_telegram, new (ko'rib chiqilmoqda), approved yoki rejected."""
    return {"status": services.public_status(status_token)}


# --- Invoice bo'limi ----------------------------------------------------------------------


class ApplicationOut(Schema):
    id: UUID
    first_name: str
    last_name: str
    phone: str
    region: str
    district: str
    experience_years: int
    specialties: list[str]
    channel: Application.Channel
    verification: Application.Verification
    telegram_phone: str
    status: Application.Status
    assigned_to_id: UUID | None
    assigned_to_name: str | None
    claimed_at: datetime | None
    contact_attempts: int
    reject_reason: str
    reject_comment: str
    reviewed_at: datetime | None
    created_at: datetime

    @staticmethod
    def resolve_assigned_to_name(application):
        user = application.assigned_to
        return user.full_name or user.phone if user else None


class ApplicationMediaOut(MediaOut):
    kind: MediaAsset.Kind


class ApplicationDetailOut(ApplicationOut):
    age: int | None
    team_size: int | None
    monthly_objects: int | None
    work_areas: str
    price_per_m2: int | None
    warranty: str
    reference_phones: list[str]
    media: list[ApplicationMediaOut] = Field(description="Bajargan ishlaridan rasm va videolar")
    previous: list[ApplicationOut] = Field(description="Shu raqamdan kelgan oldingi arizalar")

    @staticmethod
    def resolve_media(application):
        return application.media.order_by("created_at", "id")

    @staticmethod
    def resolve_previous(application):
        return _applications().filter(phone=application.phone).exclude(pk=application.pk)


class ApproveIn(Schema):
    """Qo'ng'iroqda aniqlangan tuzatishlar. Yuborilmagan maydon arizadagidek qoladi."""

    first_name: Name = None
    last_name: Name = None
    phone: Phone = None
    region: Name = None
    district: OptionalName = None
    experience_years: int = Field(None, ge=0, le=70)
    specialties: list[Specialty] = Field(None, max_length=10)


class ApprovedOut(Schema):
    usta_id: UUID
    referral_code: str


class RejectIn(Schema):
    reason: Application.RejectReason
    comment: str = Field("", max_length=255)


ApplicationOrdering = Literal[
    "created_at", "-created_at", "first_name", "-first_name", "verification", "-verification"
]


def _applications():
    return Application.objects.select_related("assigned_to").order_by("created_at", "id")


@staff_router.get("/applications", response=list[ApplicationOut])
@paginate
def list_applications(
    request,
    status: Application.Status | None = None,
    verification: Application.Verification | None = None,
    region: str | None = None,
    search: str | None = None,
    ordering: ApplicationOrdering = "created_at",
):
    applications = _applications()
    if status:
        applications = applications.filter(status=status)
    if verification:
        applications = applications.filter(verification=verification)
    if region:
        applications = applications.filter(region=region)
    if search:
        for word in search.split():
            applications = applications.filter(
                Q(first_name__icontains=word)
                | Q(last_name__icontains=word)
                | Q(phone__contains=word)
            )
    verifications = by_choice("verification", Application.Verification)
    return sort(applications, ordering, {"verification": verifications})


@staff_router.get("/applications/{application_id}", response=ApplicationDetailOut)
def get_application(request, application_id: UUID):
    return get_object_or_404(_applications(), pk=application_id)


@staff_router.post("/applications/{application_id}/claim", response=ApplicationOut)
def claim_application(request, application_id: UUID):
    """Arizani olish. 15 daqiqa harakat bo'lmasa, ariza ro'yxatga qaytadi."""
    return services.claim(actor=request.auth, application_id=application_id)


@staff_router.post("/applications/{application_id}/release", response=ApplicationOut)
def release_application(request, application_id: UUID):
    return services.release(actor=request.auth, application_id=application_id)


@staff_router.post("/applications/{application_id}/no-answer", response=ApplicationOut)
def application_no_answer(request, application_id: UUID):
    """Urinish soni oshadi, ariza ro'yxatga qaytadi."""
    return services.no_answer(actor=request.auth, application_id=application_id)


@staff_router.post("/applications/{application_id}/approve", response=ApprovedOut)
def approve_application(request, application_id: UUID, data: ApproveIn | None = None):
    """Usta, hamyon, referal kod va ruletka spini birga yaratiladi. Ustaga xabar boradi."""
    corrections = data.dict(exclude_unset=True) if data else {}
    usta = services.approve(
        actor=request.auth, application_id=application_id, corrections=corrections
    )
    return {"usta_id": usta.pk, "referral_code": usta.referral_code}


@staff_router.post("/applications/{application_id}/reject", response=ApplicationOut)
def reject_application(request, application_id: UUID, data: RejectIn):
    """`unreachable` uchun kamida 3 marta javobsiz qo'ng'iroq kerak."""
    return services.reject(actor=request.auth, application_id=application_id, **data.dict())
