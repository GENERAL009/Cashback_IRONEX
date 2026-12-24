"""Outbox: voqea yozish va uni qayta ishlovchi funksiyani ro'yxatdan o'tkazish."""

import logging
from collections.abc import Callable
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from modules.core.services import get_setting

from . import channels
from .models import Notification, OutboxEvent

logger = logging.getLogger(__name__)

MAX_ATTEMPTS = 8
Handler = Callable[[OutboxEvent], None]
_handlers: dict[str, Handler] = {}


def on_event(event_type: str) -> Callable[[Handler], Handler]:
    """Modul o'z voqeasini tinglaydi: `@on_event("level.reached")`."""

    def register(handler: Handler) -> Handler:
        _handlers[event_type] = handler
        return handler

    return register


def publish(event_type: str, /, **payload) -> OutboxEvent:
    """Asosiy tranzaksiya ichida chaqiriladi. Telefon raqam emas, faqat ID yuboriladi."""
    return OutboxEvent.objects.create(type=event_type, payload=payload)


def dispatch_next() -> bool:
    """Navbatdagi bitta voqeani qayta ishlaydi. Voqea qolmagan bo'lsa, False."""
    with transaction.atomic():
        event = (
            OutboxEvent.objects.select_for_update(skip_locked=True)
            .filter(status=OutboxEvent.Status.PENDING, next_attempt_at__lte=timezone.now())
            .order_by("next_attempt_at")
            .first()
        )
        if event is None:
            return False

        event.attempts += 1
        try:
            with transaction.atomic():
                _handlers[event.type](event)
            event.status = OutboxEvent.Status.SENT
        except Exception:
            logger.exception("Outbox xatosi: %s %s", event.type, event.pk)
            event.next_attempt_at = timezone.now() + timedelta(seconds=10 * 2**event.attempts)
            if event.attempts >= MAX_ATTEMPTS:
                event.status = OutboxEvent.Status.FAILED
        event.save()
        return True


def notify(
    user, template: str, text: str, *, title: str = "", app_text: str = "", sms: bool = False
) -> None:
    """Foydalanuvchiga xabar: avval Telegram, u yo'q yoki bloklangan bo'lsa va `sms` bo'lsa, SMS.

    `title` berilsa, xabar kabinetda ham ko'rinadi. Matnda maxfiy kod bo'lsa, kabinet uchun
    kodsiz `app_text` beriladi: bu matn bazada ochiq saqlanadi.
    Vaqtinchalik tarmoq xatosi yuqoriga ko'tariladi, outbox keyinroq qayta urinadi.
    """
    account = getattr(user, "telegram", None)
    if account and not account.bot_blocked:
        try:
            channels.send_telegram(account.telegram_id, text)
        except channels.ChannelUnavailable:
            # Token yo'qligi ustaning aybi emas: faqat haqiqiy rad javobida belgilanadi
            if settings.TELEGRAM_BOT_TOKEN:
                account.bot_blocked = True
                account.save(update_fields=["bot_blocked"])
        else:
            _log(user, Notification.Channel.TELEGRAM, template, title, app_text or text)
            return
    if sms:
        channels.send_sms(user.phone, text)
        _log(user, Notification.Channel.SMS, template, title, app_text or text)
    elif title:
        _log(user, Notification.Channel.APP, template, title, app_text or text)


def notify_operators(text: str) -> None:
    """Operatorlar guruhi. Guruh sozlanmagan bo'lsa, hech narsa qilmaydi: adminkada baribir bor."""
    chat_id = get_setting("operators_chat_id")
    if not chat_id:
        return
    try:
        channels.send_telegram(chat_id, text)
    except channels.ChannelUnavailable:
        logger.warning("Operatorlar guruhiga xabar yetmadi, operators_chat_id ni tekshiring")


def _log(user, channel: str, template: str, title: str, text: str) -> None:
    Notification.objects.create(
        user=user,
        channel=channel,
        template=template,
        status=Notification.Status.SENT,
        title=title,
        # Sarlavhasiz xabar (masalan, kirish kodi) matni saqlanmaydi
        text=text if title else "",
    )


def inbox(user):
    """Kabinetdagi xabarlar, yangisi birinchi."""
    return Notification.objects.filter(user=user).exclude(title="").order_by("-created_at", "-id")


def mark_all_read(user) -> None:
    inbox(user).filter(read_at=None).update(read_at=timezone.now())


def retry_failed() -> int:
    """Tashqi xizmat tuzalgach, xato bo'lib qolgan voqealarni qayta navbatga qo'yadi."""
    return OutboxEvent.objects.filter(status=OutboxEvent.Status.FAILED).update(
        status=OutboxEvent.Status.PENDING, attempts=0, next_attempt_at=timezone.now()
    )
