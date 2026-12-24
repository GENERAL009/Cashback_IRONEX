"""Tashqi kanallar. Worker ichidan chaqiriladi, HTTP so'rov ichidan emas."""

import json
import logging
import urllib.error
import urllib.request

from django.conf import settings

from modules.core.phone import mask_phone

logger = logging.getLogger(__name__)
TIMEOUT = 5


class ChannelUnavailable(Exception):
    """Kanal bu odamga yetkaza olmaydi: qayta urinish foydasiz, boshqa kanal kerak."""


def send_telegram(chat_id: int | str, text: str) -> None:
    if not settings.TELEGRAM_BOT_TOKEN:
        raise ChannelUnavailable("TELEGRAM_BOT_TOKEN berilmagan")
    request = urllib.request.Request(
        f"https://api.telegram.org/bot{settings.TELEGRAM_BOT_TOKEN}/sendMessage",
        data=json.dumps({"chat_id": chat_id, "text": text}).encode(),
        headers={"Content-Type": "application/json"},
    )
    try:
        urllib.request.urlopen(request, timeout=TIMEOUT).close()
    except urllib.error.HTTPError as error:
        # 403: bot bloklangan, 400: chat topilmadi
        if error.code in (400, 403):
            raise ChannelUnavailable(f"Telegram: {error.code}") from None
        # `from None`: xato matnidagi manzilda bot tokeni bor, logga tushmasin
        raise RuntimeError(f"Telegram: {error.code}") from None
    except OSError as error:
        raise RuntimeError(f"Telegram: {type(error).__name__}") from None


def send_sms(phone: str, text: str) -> None:
    """SMS provayder hali tanlanmagan (docs T-10). Lokal muhitda matn logga chiqadi.

    Provayder ulanganda faqat shu funksiya o'zgaradi.
    """
    if not settings.DEBUG:
        raise RuntimeError("SMS provayder ulanmagan")
    logger.info("SMS %s: %s", mask_phone(phone), text)
