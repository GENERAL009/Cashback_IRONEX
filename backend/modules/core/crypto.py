"""Qayta o'qilishi kerak bo'lgan sirlar uchun: TOTP kaliti, sovg'a topshirish kodi, ariza havolasi.

Kalit SECRET_KEY dan olinadi: u almashsa, eski shifrlar o'qilmaydi (TOTP ni admin qayta tiklaydi).
"""

import base64
import hashlib
import hmac
import secrets

from django.conf import settings

NONCE_SIZE = 16
TAG_SIZE = 16


def _key(purpose: str) -> bytes:
    return hmac.digest(settings.SECRET_KEY.encode(), f"ironex.{purpose}".encode(), "sha256")


def _mask(data: bytes, nonce: bytes) -> bytes:
    stream = hashlib.shake_256(_key("encrypt") + nonce).digest(len(data))
    return bytes(a ^ b for a, b in zip(data, stream, strict=True))


def encrypt(text: str) -> str:
    nonce = secrets.token_bytes(NONCE_SIZE)
    body = nonce + _mask(text.encode(), nonce)
    tag = hmac.digest(_key("sign"), body, "sha256")[:TAG_SIZE]
    return base64.urlsafe_b64encode(body + tag).decode().rstrip("=")


def decrypt(token: str) -> str | None:
    """Buzilgan yoki begona matn uchun None."""
    try:
        raw = base64.urlsafe_b64decode(token + "=" * (-len(token) % 4))
    except ValueError:
        return None
    body, tag = raw[:-TAG_SIZE], raw[-TAG_SIZE:]
    if len(body) < NONCE_SIZE:
        return None
    if not hmac.compare_digest(tag, hmac.digest(_key("sign"), body, "sha256")[:TAG_SIZE]):
        return None
    return _mask(body[NONCE_SIZE:], body[:NONCE_SIZE]).decode()


def hash_token(token: str) -> str:
    """Uzun tasodifiy tokenlar uchun: bazada faqat xesh turadi."""
    return hashlib.sha256(token.encode()).hexdigest()


def keyed_hash(value: str) -> str:
    """Qisqa kodlar uchun: SECRET_KEY siz terib topib bo'lmaydi."""
    return hmac.new(_key("code"), value.encode(), "sha256").hexdigest()
