"""Rol bo'yicha himoya. Router yoki endpoint ga `auth=staff_only` qilib beriladi."""

from django.conf import settings
from ninja.security import SessionAuth

from modules.core.errors import AppError

from .models import User


class RoleAuth(SessionAuth):
    """Sessiya cookie si va CSRF ni tekshiradi, keyin rolni solishtiradi."""

    def __init__(self, *roles: User.Role, check_totp: bool = False):
        self.roles = roles
        self.check_totp = check_totp
        super().__init__(csrf=True)

    def authenticate(self, request, key):
        user = request.user
        if not user.is_authenticated or not user.is_active:
            return None
        if user.role not in self.roles:
            raise AppError("forbidden", "Bu amalga ruxsatingiz yo'q", status=403)
        if self.check_totp and settings.STAFF_TOTP_REQUIRED and not user.totp_enabled:
            raise AppError("totp_setup_required", "Avval autentifikatorni ulang", status=403)
        return user


any_user = RoleAuth(*User.Role)
# TOTP hali ulanmagan xodim ham o'ta oladi: uni ulash sahifasi uchun
staff_self = RoleAuth(User.Role.OPERATOR, User.Role.ADMIN)
usta_only = RoleAuth(User.Role.USTA)
staff_only = RoleAuth(User.Role.OPERATOR, User.Role.ADMIN, check_totp=True)
admin_only = RoleAuth(User.Role.ADMIN, check_totp=True)
