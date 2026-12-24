"""So'rov yuborgan IP. Audit va limitlar uchun, servislarga uzatib yurmaslik uchun kontekstda."""

from contextvars import ContextVar

from django.core.exceptions import ValidationError
from django.core.validators import validate_ipv46_address

_client_ip: ContextVar[str | None] = ContextVar("client_ip", default=None)


def client_ip() -> str | None:
    return _client_ip.get()


class ClientIPMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        # Oxirgi qiymatni o'zimizning Caddy qo'shadi, oldingilarini mijoz soxtalashtirishi mumkin
        forwarded = request.headers.get("X-Forwarded-For", "").split(",")[-1].strip()
        ip = forwarded or request.META.get("REMOTE_ADDR")
        try:
            validate_ipv46_address(ip)
        except ValidationError, TypeError:
            ip = None
        token = _client_ip.set(ip)
        try:
            return self.get_response(request)
        finally:
            _client_ip.reset(token)
