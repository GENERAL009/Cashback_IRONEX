import logging

from celery import shared_task

from modules.core.services import set_wallet_mismatches

from . import services

logger = logging.getLogger(__name__)


@shared_task
def check_wallets() -> None:
    mismatches = services.find_wallet_mismatches()
    set_wallet_mismatches(len(mismatches))
    if mismatches:
        logger.error("Hamyon balansi yozuvlarga mos emas: %s", mismatches)


@shared_task
def drop_levels() -> None:
    services.drop_levels()
