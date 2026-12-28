from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from django.contrib.auth import login
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.views.decorators.csrf import csrf_protect
from ninja import File, Router, Schema, Status, UploadedFile
from ninja.decorators import decorate_view
from ninja.pagination import paginate
from pydantic import Field, StringConstraints, field_validator

from modules.catalog.api import MediaOut
from modules.catalog.models import MediaAsset
from modules.core.ordering import sort
from modules.core.schemas import Name, OptionalName, Phone
from modules.crm.models import Usta
from modules.identity.api import MeOut
from modules.identity.permissions import staff_only

from . import services
from .models import Application

public_router = Router()
auth_router = Router()
staff_router = Router(auth=staff_only)

Specialty = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=32)]

# --- Ochiq qism ---------------------------------------------------------------------------


class ApplicationIn(Schema):
    first_name: Name
    last_name: Name
    phone: Phone
    region: OptionalName = ""
    district: OptionalName = ""
    experience_years: int = Field(0, ge=0, le=70)
    specialties: list[Specialty] = Field([], max_length=10)
    age: int | None = Field(None, ge=16, le=80)
    team_size: int | None = Field(None, ge=1, le=500)
    monthly_objects: int | None = Field(None, ge=1, le=100)
    warranty: str = Field("", max_length=100)
    reference_phones: list[Phone] = Field(
        [], max_length=2, description="Oxirgi buyurtmachilar, ularning roziligi bilan"
    )
    consent: bool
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


class ApplicationStatusOut(Schema):
    status: Application.Status
    reject_reason: str = Field(description="Rad etilmagan bo'lsa, bo'sh")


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
    """new (ko'rib chiqilmoqda), approved yoki rejected."""
    return services.public_status(status_token)


# --- Kirish -------------------------------------------------------------------------------
# identity da emas: ariza hali ko'rilmagan bo'lsa, javobda shu aytiladi


class OtpVerifyIn(Schema):
    request_id: UUID
    code: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=10)]


@auth_router.post("/otp/verify", response=MeOut)
@decorate_view(csrf_protect)
def otp_verify(request, data: OtpVerifyIn):
    """Kod to'g'ri bo'lsa sessiya ochiladi.

    400 `invalid_code` (`error.attempts_left` bilan), `code_expired`, `too_many_attempts`. Kod
    to'g'ri, lekin kabinet yo'q bo'lsa 403: `application_pending`, `application_rejected`,
    `not_registered`, `blocked` yoki `password_required` (xodim raqami).
    """
    user = services.login_by_code(data.request_id, data.code)
    login(request, user)
    return user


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
    age: int | None
    team_size: int | None
    monthly_objects: int | None
    warranty: str = Field(description="Ha yoki Yo'q, eski arizada erkin matn")
    phone_confirmed: bool = Field(
        description="Raqam egasi kod bilan kirib ko'rgan yoki operator u bilan gaplashgan"
    )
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
    work_areas: str
    price_per_m2: int | None
    reference_phones: list[str]
    media: list[ApplicationMediaOut] = Field(description="Bajargan ishlaridan rasm va videolar")
    previous: list[ApplicationOut] = Field(description="Shu raqamdan kelgan oldingi arizalar")
    existing_usta_id: UUID | None = Field(
        description="Raqam ro'yxatda bor, qabul qilib bo'lmaydi. Usta saytga kod bilan kiradi"
    )

    @staticmethod
    def resolve_media(application):
        return application.media.order_by("created_at", "id")

    @staticmethod
    def resolve_previous(application):
        return _applications().filter(phone=application.phone).exclude(pk=application.pk)

    @staticmethod
    def resolve_existing_usta_id(application):
        ustas = Usta.objects.filter(user__phone=application.phone)
        return ustas.values_list("pk", flat=True).first()


class ApproveIn(Schema):
    """Qo'ng'iroqda aniqlangan tuzatishlar. Yuborilmagan maydon arizadagidek qoladi."""

    first_name: Name = None
    last_name: Name = None
    phone: Phone = None
    region: Name = None
    district: OptionalName = None
    experience_years: int = Field(None, ge=0, le=70)
    specialties: list[Specialty] = Field(None, max_length=10)
    phone_confirmed: bool = Field(None, description="Raqam egasi bilan gaplashildi")


class ApprovedOut(Schema):
    usta_id: UUID


class RejectIn(Schema):
    reason: Application.RejectReason
    comment: str = Field("", max_length=255)


ApplicationOrdering = Literal["created_at", "-created_at", "first_name", "-first_name"]


def _applications():
    return Application.objects.select_related("assigned_to").order_by("created_at", "id")


@staff_router.get("/applications", response=list[ApplicationOut])
@paginate
def list_applications(
    request,
    status: Application.Status | None = None,
    phone_confirmed: bool | None = None,
    region: str | None = None,
    search: str | None = None,
    ordering: ApplicationOrdering = "created_at",
):
    applications = _applications()
    if status:
        applications = applications.filter(status=status)
    if phone_confirmed is not None:
        applications = applications.filter(phone_confirmed=phone_confirmed)
    if region:
        applications = applications.filter(region=region)
    if search:
        for word in search.split():
            applications = applications.filter(
                Q(first_name__icontains=word)
                | Q(last_name__icontains=word)
                | Q(phone__contains=word)
            )
    return sort(applications, ordering)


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
    """Usta, hamyon va ruletka spini birga yaratiladi.

    Arizada hudud bo'lmasa, `region` yuborilishi shart, aks holda 409 `region_required`.
    """
    corrections = data.dict(exclude_unset=True) if data else {}
    usta = services.approve(
        actor=request.auth, application_id=application_id, corrections=corrections
    )
    return {"usta_id": usta.pk}


@staff_router.post("/applications/{application_id}/reject", response=ApplicationOut)
def reject_application(request, application_id: UUID, data: RejectIn):
    """`unreachable` uchun kamida 3 marta javobsiz qo'ng'iroq kerak."""
    return services.reject(actor=request.auth, application_id=application_id, **data.dict())
