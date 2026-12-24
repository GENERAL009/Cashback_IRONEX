import logging

from celery import shared_task

from modules.notifications import channels
from modules.notifications.services import notify

from .models import User
from .services import issue_otp

logger = logging.getLogger(__name__)


@shared_task
def send_otp(phone: str) -> None:
    issued = issue_otp(phone)
    if issued:
        deliver_otp(*issued)


@shared_task
def send_dev_otp(user_id: str, code: str) -> None:
    """Faqat DEBUG: kod API javobida ham ko'ringan, shuning uchun qayta yaratilmaydi."""
    deliver_otp(User.objects.get(pk=user_id), code)


def deliver_otp(user: User, code: str) -> None:
    text = f"IRONEX kirish kodi: {code}. Uni hech kimga aytmang."
    try:
        notify(user, "auth.otp", text, sms=True)
    except Exception:
        # Telegram vaqtincha ishlamasa, kod kutib turmaydi: darhol SMS
        logger.exception("Kirish kodi yetmadi, SMS orqali yuborilmoqda")
        channels.send_sms(user.phone, text)
