from datetime import timedelta

from celery import shared_task
from django.utils import timezone

from modules.notifications import sms
from modules.notifications.models import SmsMessage

from .models import LoginCode


@shared_task
def clean_login_codes() -> None:
    """Yuborilmay qolgan SMS matnini, bir haftadan keyin esa yozuvlarning o'zini o'chiradi."""
    sms.expire_old()
    week_ago = timezone.now() - timedelta(days=7)
    LoginCode.objects.filter(created_at__lt=week_ago).delete()
    SmsMessage.objects.filter(created_at__lt=week_ago).delete()
