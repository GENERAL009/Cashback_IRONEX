import logging

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from modules.backoffice.demo.builder import DemoBuilder, add_missing_passwords
from modules.backoffice.demo.data import JASUR_PHONE, USTA_PASSWORD
from modules.crm.models import SalesOrder, Usta

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = "Lokal ko'rish uchun namuna: ustalar, zakazlar, sovg'alar. Faqat bo'sh bazaga yoziladi."

    def add_arguments(self, parser):
        parser.add_argument(
            "--auto",
            action="store_true",
            help="Konteyner ishga tushganda: DEMO_DATA o'chiq bo'lsa yoki xato chiqsa, jim o'tadi",
        )

    def handle(self, *args, auto: bool = False, **options):
        if auto and not (settings.DEBUG and settings.DEMO_DATA):
            return
        if not settings.DEBUG:
            raise CommandError("Namuna ma'lumot faqat lokal muhit uchun (DEBUG=True)")
        if Usta.objects.exists() or SalesOrder.objects.exists():
            add_missing_passwords()
            self.stdout.write("Bazada usta yoki zakaz bor, namuna ma'lumot qo'shilmadi")
            return
        self.stdout.write("Namuna ma'lumot yozilmoqda, bir daqiqagacha vaqt oladi...")
        try:
            with transaction.atomic():
                DemoBuilder().build()
        except Exception:
            if not auto:
                raise
            # Namuna yozilmasa ham sayt ishga tushishi kerak
            logger.exception("Namuna ma'lumot yozilmadi")
            return
        self.stdout.write(self.style.SUCCESS(f"Tayyor. Usta: {JASUR_PHONE}, {USTA_PASSWORD}"))
