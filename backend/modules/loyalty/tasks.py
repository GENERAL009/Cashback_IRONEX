import logging

from celery import shared_task

from modules.notifications.services import publish

from . import services

logger = logging.getLogger(__name__)


@shared_task
def release_due_cashbacks() -> None:
    """Muddati kelgan cashbacklarni ochadi. Bittasidagi xato qolganini to'xtatmaydi."""
    for accrual_id in services.due_accrual_ids():
        try:
            services.release_accrual(accrual_id)
        except Exception:
            logger.exception("Cashback ochilmadi: %s", accrual_id)


@shared_task
def check_wallets() -> None:
    mismatches = services.find_wallet_mismatches()
    if mismatches:
        logger.error("Hamyon balansi yozuvlarga mos emas: %s", mismatches)
        publish("wallet.mismatch", count=len(mismatches))
