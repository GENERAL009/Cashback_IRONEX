from celery import shared_task

from modules.notifications.services import publish

from .services import overdue_claims


@shared_task
def remind_overdue_gifts() -> None:
    count = overdue_claims().count()
    if count:
        publish("gift.overdue", count=count)
