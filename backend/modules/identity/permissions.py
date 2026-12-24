"""Rol bo'yicha himoya. Router yoki endpoint ga `auth=staff_only` qilib beriladi."""

from ninja.security import SessionAuth

from modules.core.errors import AppError

from .models import User


class RoleAuth(SessionAuth):
    """Sessiya cookie si va CSRF ni tekshiradi, keyin rolni solishtiradi."""

    def __init__(self, *roles: User.Role):
        self.roles = roles
        super().__init__(csrf=True)

    def authenticate(self, request, key):
        user = request.user
        if not user.is_authenticated or not user.is_active:
            return None
        if user.role not in self.roles:
            raise AppError("forbidden", "Bu amalga ruxsatingiz yo'q", status=403)
        return user


any_user = RoleAuth(*User.Role)
usta_only = RoleAuth(User.Role.USTA)
staff_only = RoleAuth(User.Role.OPERATOR, User.Role.ADMIN)
admin_only = RoleAuth(User.Role.ADMIN)
