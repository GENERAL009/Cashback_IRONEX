"""Barcha API xatolari bitta ko'rinishda qaytadi: docs/06-api.md, 6.1."""

import logging

from django.http import Http404
from ninja import NinjaAPI
from ninja.errors import AuthenticationError, HttpError, ValidationError
from redis.exceptions import RedisError

logger = logging.getLogger(__name__)


class AppError(Exception):
    """Servislar ko'taradigan, foydalanuvchiga ko'rsatiladigan xato."""

    def __init__(self, code: str, message: str, status: int = 409, fields: dict | None = None):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = status
        self.fields = fields or {}


HTTP_CODES = {400: "bad_request", 401: "unauthenticated", 403: "forbidden", 404: "not_found"}


def register_error_handlers(api: NinjaAPI) -> None:
    def respond(request, status, code, message, fields=None):
        body = {"error": {"code": code, "message": message, "fields": fields or {}}}
        return api.create_response(request, body, status=status)

    @api.exception_handler(AppError)
    def app_error(request, exc):
        return respond(request, exc.status, exc.code, exc.message, exc.fields)

    @api.exception_handler(RedisError)
    def redis_down(request, exc):
        """Zakaz, cashback va sovg'a Redisga bog'liq emas. Kirish va kodlar uni kutadi."""
        logger.error("Redis ishlamayapti: %s", exc)
        message = "Xizmat vaqtincha ishlamayapti. Birozdan keyin qayta urinib ko'ring"
        return respond(request, 503, "service_unavailable", message)

    @api.exception_handler(AuthenticationError)
    def unauthenticated(request, exc):
        return respond(request, 401, "unauthenticated", "Avval tizimga kiring")

    @api.exception_handler(Http404)
    def not_found(request, exc):
        return respond(request, 404, "not_found", "Topilmadi")

    @api.exception_handler(HttpError)
    def http_error(request, exc):
        return respond(request, exc.status_code, HTTP_CODES.get(exc.status_code, "error"), str(exc))

    @api.exception_handler(ValidationError)
    def invalid(request, exc):
        fields = {".".join(str(part) for part in e["loc"][1:]): e["msg"] for e in exc.errors}
        return respond(request, 422, "validation_error", "Maydonlarni tekshiring", fields)
