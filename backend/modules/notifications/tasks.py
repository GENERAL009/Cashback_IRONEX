from celery import shared_task

from .services import dispatch_next

BATCH_SIZE = 100


@shared_task
def dispatch_outbox() -> None:
    for _ in range(BATCH_SIZE):
        if not dispatch_next():
            break
