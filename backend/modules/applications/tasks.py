from celery import shared_task

from . import services


@shared_task
def release_stale_claims() -> None:
    services.release_stale_claims()
