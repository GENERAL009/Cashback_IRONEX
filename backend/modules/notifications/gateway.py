"""OTP Sender ilovasi uchun manzillar: /gateway/... (docs 6.7).

Format telefondagi ilovada qotirilgan, shuning uchun u saytning API sidan alohida: manzili,
kaliti va xato ko'rinishi boshqacha. Ularni ilovani yangilamasdan o'zgartirib bo'lmaydi.
"""

import logging
import secrets
import socket
from datetime import datetime
from typing import Literal
from uuid import UUID

from django.conf import settings
from ninja import NinjaAPI, Schema
from ninja.errors import AuthenticationError, ValidationError
from ninja.security import HttpBearer
from redis.exceptions import RedisError

from . import sms

logger = logging.getLogger(__name__)


class GatewayKey(HttpBearer):
    def authenticate(self, request, token):
        key = settings.GATEWAY_KEY
        return bool(key) and secrets.compare_digest(token.encode(), key.encode())


gateway = NinjaAPI(
    title="OTP Sender",
    urls_namespace="gateway",
    auth=GatewayKey(),
    docs_url="/docs" if settings.DEBUG else None,
    openapi_url="/openapi.json" if settings.DEBUG else None,
)


def _error(request, status: int, code: str, message: str):
    return gateway.create_response(request, {"error": code, "message": message}, status=status)


@gateway.exception_handler(AuthenticationError)
def unauthorized(request, exc):
    return _error(request, 401, "unauthorized", "Kalit noto'g'ri")


@gateway.exception_handler(ValidationError)
def invalid(request, exc):
    return _error(request, 400, "invalid_request", "So'rov noto'g'ri tuzilgan")


@gateway.exception_handler(RedisError)
def redis_down(request, exc):
    logger.error("Redis ishlamayapti: %s", exc)
    return _error(request, 503, "service_unavailable", "Xizmat vaqtincha ishlamayapti")


class JobOut(Schema):
    id: UUID
    phone: str
    text: str
    expires_at: datetime
    expires_in: int


class JobsOut(Schema):
    jobs: list[JobOut]


class StatusIn(Schema):
    status: Literal["sent", "delivered", "failed"]
    error: str | None = None


@gateway.get("/jobs", response=JobsOut)
def jobs(request):
    """Vazifa bo'lmasa 25 soniyagacha kutadi, keyin bo'sh ro'yxat qaytaradi."""
    return {"jobs": sms.wait_for_jobs(lambda: _is_connected(request))}


@gateway.post("/jobs/{message_id}/status", response=dict[str, bool])
def job_status(request, message_id: UUID, data: StatusIn):
    if not sms.report(message_id, data.status, data.error or ""):
        return _error(request, 404, "not_found", "Bunday vazifa yo'q")
    return {"ok": True}


def _is_connected(request) -> bool:
    """So'rov yuborgan tomon ulanishni yopmaganmi. Caddy telefon uzilsa, buni ham uzadi."""
    connection = _socket(request)
    if connection is None:
        return True
    try:
        return connection.recv(1, socket.MSG_PEEK | socket.MSG_DONTWAIT) != b""
    except BlockingIOError:  # ochiq, yangi ma'lumot yo'q
        return True
    except OSError:
        return False


def _socket(request) -> socket.socket | None:
    if "gunicorn.socket" in request.environ:
        return request.environ["gunicorn.socket"]
    # runserver soketni rasman bermaydi, u so'rov tanasini o'qiydigan oqim ichida
    stream = getattr(request.environ.get("wsgi.input"), "_read", None)
    raw = getattr(getattr(stream, "__self__", None), "raw", None)
    return getattr(raw, "_sock", None)
