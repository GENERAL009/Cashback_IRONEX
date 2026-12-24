from uuid import UUID

from django.contrib.auth import authenticate, login, logout
from django.middleware.csrf import get_token
from django.views.decorators.csrf import csrf_protect
from ninja import Router, Schema, Status
from ninja.decorators import decorate_view

from modules.core.errors import AppError

from .models import User
from .permissions import any_user

router = Router()


class StaffLoginIn(Schema):
    phone: str
    password: str


class MeOut(Schema):
    id: UUID
    phone: str
    role: User.Role


@router.get("/csrf", response=dict[str, str])
def csrf(request):
    """CSRF cookie ni o'rnatadi. Qiymat X-CSRFToken sarlavhasida qaytariladi."""
    return {"csrf_token": get_token(request)}


# TODO(1-bosqich): urinish limiti va TOTP (docs/03-oqimlar.md, 3.4)
@router.post("/staff/login", response=MeOut)
@decorate_view(csrf_protect)
def staff_login(request, data: StaffLoginIn):
    user = authenticate(request, phone=data.phone, password=data.password)
    if user is None or user.role == User.Role.USTA:
        raise AppError("invalid_credentials", "Telefon yoki parol noto'g'ri", status=401)
    login(request, user)
    return user


@router.post("/logout", auth=any_user, response={204: None})
def staff_logout(request):
    logout(request)
    return Status(204, None)


@router.get("/me", auth=any_user, response=MeOut)
def me(request):
    return request.auth
