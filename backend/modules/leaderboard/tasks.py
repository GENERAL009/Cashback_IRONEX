from celery import shared_task

from . import services


@shared_task
def freeze_last_month() -> None:
    """Har kuni ishlaydi: 1-sanada server o'chiq bo'lsa ham oy muzlatiladi."""
    services.freeze(services.last_closed_period())


@shared_task
def send_overtaken() -> None:
    services.publish_overtaken()


@shared_task
def send_weekly_progress() -> None:
    services.publish_weekly_progress()
