from django.apps import apps
from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import transaction

from modules.core.models import Setting
from modules.core.services import DEFAULT_SETTINGS

CATEGORIES = {
    "profnastil": "Profnastil",
    "rezka": "Metall rezka",
    "gibka": "Metall gibka",
    "stellaj": "Stellaj",
}
# nomi, kerakli ball, foiz (bazis punkt). Taxminiy qiymatlar: docs/README.md, T-4
LEVELS = [
    ("Bronza", 0, 200),
    ("Kumush", 5_000, 250),
    ("Oltin", 20_000, 300),
    ("Platina", 50_000, 400),
]
# sovrin turi, qiymati, ehtimol (bazis punkt). Asbob sektorini admin sovg'a kiritgach qo'shadi
WHEEL = [
    ("coin", 5_000, 4500),
    ("coin", 10_000, 2800),
    ("coin", 25_000, 1600),
    ("spin", 1, 800),
    ("coin", 100_000, 300),
]


class Command(BaseCommand):
    help = "Boshlang'ich ma'lumot. Qayta ishga tushsa, mavjud qiymatlarga tegmaydi."

    @transaction.atomic
    def handle(self, *args, **options):
        # Modellar nomi bo'yicha olinadi: core boshqa modullarni import qilmaydi
        Category = apps.get_model("catalog", "ProductCategory")
        Level = apps.get_model("loyalty", "Level")
        Rate = apps.get_model("loyalty", "CashbackRate")
        User = apps.get_model("identity", "User")

        for key, value in DEFAULT_SETTINGS.items():
            Setting.objects.get_or_create(key=key, defaults={"value": value})
        for code, name in CATEGORIES.items():
            Category.objects.get_or_create(code=code, defaults={"name": name})
        for position, (name, min_ball, rate_bps) in enumerate(LEVELS, start=1):
            level, created = Level.objects.get_or_create(
                position=position, defaults={"name": name, "min_ball": min_ball}
            )
            if created:
                Rate.objects.create(level=level, rate_bps=rate_bps)

        Campaign = apps.get_model("promo", "RouletteCampaign")
        Segment = apps.get_model("promo", "RouletteSegment")
        if not Campaign.objects.exists():
            campaign = Campaign.objects.create(name="Yangi usta", version=1, is_active=True)
            for position, (prize_type, value, weight) in enumerate(WHEEL, start=1):
                Segment.objects.create(
                    campaign=campaign,
                    prize_type=prize_type,
                    value=value,
                    weight=weight,
                    position=position,
                )

        phone = settings.DEV_ADMIN_PHONE
        if settings.DEBUG and phone and not User.objects.filter(phone=phone).exists():
            User.objects.create_user(phone, settings.DEV_ADMIN_PASSWORD, role=User.Role.ADMIN)

        self.stdout.write(self.style.SUCCESS("Boshlang'ich ma'lumot tayyor"))
