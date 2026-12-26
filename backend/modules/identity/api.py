from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from django.contrib.auth import login, logout
from django.db.models import Q
from django.middleware.csrf import get_token
from django.shortcuts import get_object_or_404
from django.views.decorators.csrf import csrf_protect
from ninja import Router, Schema, Status
from ninja.decorators import decorate_view
from ninja.pagination import paginate
from pydantic import Field, StringConstraints

from modules.core.schemas import Name, Phone
from modules.notifications.services import inbox, mark_all_read

from . import services
from .models import User
from .permissions import admin_only, any_user, staff_self, usta_only

router = Router()
usta_router = Router(auth=usta_only)
staff_router = Router(auth=admin_only)

Code = Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^\d{6}$")]
Password = Annotated[str, StringConstraints(min_length=8, max_length=128)]
StaffRole = Literal["operator", "admin"]


class StaffLoginIn(Schema):
    phone: str
    password: str
    totp_code: str | None = None


class MeOut(Schema):
    id: UUID
    phone: str
    role: User.Role
    full_name: str
    totp_enabled: bool


class OtpRequestIn(Schema):
    phone: Phone


class OtpVerifyIn(Schema):
    phone: Phone
    code: Code


class OtpRequestOut(Schema):
    message: str
    expires_in: int
    resend_in: int
    dev_code: str | None = Field(description="Faqat DEBUG=True da kod, serverda doim null")


class TelegramLoginOut(Schema):
    url: str | None = Field(description="Bot havolasi. Bot ulanmagan bo'lsa null")


class TelegramVerifyIn(Schema):
    token: Annotated[str, StringConstraints(min_length=1, max_length=128)]


class TotpSetupOut(Schema):
    secret: str
    otpauth_url: str


class TotpConfirmIn(Schema):
    code: Code


class PasswordChangeIn(Schema):
    old_password: str
    new_password: Password


@router.get("/csrf", response=dict[str, str])
def csrf(request):
    """CSRF cookie ni o'rnatadi. Qiymat X-CSRFToken sarlavhasida qaytariladi."""
    return {"csrf_token": get_token(request)}


@router.post("/otp/request", response=OtpRequestOut)
def otp_request(request, data: OtpRequestIn):
    """Usta uchun kirish kodi: Telegram ulangan bo'lsa bot orqali, bo'lmasa SMS.

    Raqam tizimda bo'lmasa ham javob bir xil. Bir raqamga daqiqada 1 ta, soatda 5 ta kod.
    """
    dev_code = services.request_otp(data.phone)
    return {
        "message": "Kod yuborildi",
        "expires_in": services.OTP_TTL,
        "resend_in": 60,
        "dev_code": dev_code,
    }


@router.post("/otp/verify", response=MeOut)
@decorate_view(csrf_protect)
def otp_verify(request, data: OtpVerifyIn):
    """Kod to'g'ri bo'lsa sessiya ochiladi. Bitta kodga 5 ta urinish."""
    user = services.verify_otp(data.phone, data.code)
    login(request, user)
    return user


@router.get("/telegram", response=TelegramLoginOut)
def telegram_login(request):
    """Usta uchun asosiy kirish yo'li: bot raqamni so'raydi va bir martalik havola beradi."""
    return {"url": services.telegram_login_url()}


@router.post("/telegram/verify", response=MeOut)
@decorate_view(csrf_protect)
def telegram_verify(request, data: TelegramVerifyIn):
    """Bot bergan `/kirish/telegram#<token>` havolasidagi token. 5 daqiqa, bir marta ishlaydi.

    Eskirgan yoki ishlatilgan bo'lsa, 401 `invalid_link`.
    """
    user = services.verify_login_link(data.token)
    login(request, user)
    return user


@router.post("/staff/login", response=MeOut)
@decorate_view(csrf_protect)
def staff_login(request, data: StaffLoginIn):
    """TOTP yoqilgan xodimga kodsiz so'rovda 401 `totp_required` qaytadi."""
    user = services.staff_login(request, data.phone, data.password, data.totp_code)
    login(request, user)
    return user


@router.post("/logout", auth=any_user, response={204: None})
def staff_logout(request):
    logout(request)
    return Status(204, None)


@router.get("/me", auth=any_user, response=MeOut)
def me(request):
    return request.auth


# Quyidagilar TOTP hali ulanmagan xodimga ham ochiq: aks holda uni ulab bo'lmasdi


@router.post("/totp/setup", auth=staff_self, response=TotpSetupOut)
def totp_setup(request):
    """`otpauth_url` dan QR chiziladi. Kod bilan tasdiqlanmaguncha TOTP yoqilmaydi."""
    return services.start_totp_setup(request.auth)


@router.post("/totp/confirm", auth=staff_self, response=MeOut)
def totp_confirm(request, data: TotpConfirmIn):
    return services.confirm_totp_setup(request.auth, data.code)


@router.post("/password", auth=staff_self, response=MeOut)
def change_password(request, data: PasswordChangeIn):
    """Boshqa qurilmalardagi sessiyalar yopiladi, joriysi qoladi."""
    user = services.change_password(request.auth, data.old_password, data.new_password)
    login(request, user)
    return user


# --- Usta: xabarlar -----------------------------------------------------------------------


class NotificationOut(Schema):
    id: UUID
    type: str = Field(alias="template", description="Voqea nomi: cashback.pending, gift.ready ...")
    title: str
    text: str
    created_at: datetime
    is_read: bool

    @staticmethod
    def resolve_is_read(notification):
        return notification.read_at is not None


class InboxOut(Schema):
    items: list[NotificationOut]
    count: int
    unread_count: int


@usta_router.get("/notifications", response=InboxOut)
def notifications(
    request,
    limit: Annotated[int, Field(ge=1, le=100)] = 20,
    offset: Annotated[int, Field(ge=0)] = 0,
):
    messages = inbox(request.auth)
    return {
        "items": list(messages[offset : offset + limit]),
        "count": messages.count(),
        "unread_count": messages.filter(read_at=None).count(),
    }


@usta_router.post("/notifications/read", response={204: None})
def read_notifications(request):
    """Hamma xabarni o'qilgan qiladi."""
    mark_all_read(request.auth)
    return Status(204, None)


# --- Xodimlar: faqat Admin ----------------------------------------------------------------


class StaffUserOut(MeOut):
    status: User.Status
    last_login: datetime | None
    created_at: datetime


class StaffUserIn(Schema):
    phone: Phone
    full_name: Name
    role: StaffRole
    password: Password


class StaffUserPatch(Schema):
    full_name: Name = None
    role: StaffRole = None
    status: User.Status = None
    password: Password = None


def _staff_user(user_id: UUID) -> User:
    return get_object_or_404(User.objects.exclude(role=User.Role.USTA), pk=user_id)


@staff_router.get("/users", response=list[StaffUserOut])
@paginate
def list_staff_users(request, search: str | None = None):
    users = User.objects.exclude(role=User.Role.USTA).order_by("created_at")
    if search:
        users = users.filter(Q(full_name__icontains=search) | Q(phone__contains=search))
    return users


@staff_router.post("/users", response=StaffUserOut)
def create_staff_user(request, data: StaffUserIn):
    return services.create_staff(actor=request.auth, **data.dict())


@staff_router.patch("/users/{user_id}", response=StaffUserOut)
def update_staff_user(request, user_id: UUID, data: StaffUserPatch):
    changes = data.dict(exclude_unset=True)
    return services.update_staff(actor=request.auth, user=_staff_user(user_id), changes=changes)


@staff_router.post("/users/{user_id}/reset-totp", response=StaffUserOut)
def reset_staff_totp(request, user_id: UUID):
    """Telefonini yo'qotgan xodim uchun: keyingi kirishda TOTP qaytadan ulanadi."""
    return services.reset_totp(actor=request.auth, user=_staff_user(user_id))
