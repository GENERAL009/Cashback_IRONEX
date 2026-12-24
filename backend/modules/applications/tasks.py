from celery import shared_task

from . import services


@shared_task
def expire_applications() -> None:
    services.expire_unconfirmed()
    services.release_stale_claims()
