import pytest
from django.core.management import call_command

from modules.crm.models import Usta
from modules.identity.models import User
from modules.loyalty.models import Level, Wallet


@pytest.fixture
def seeded(db):
    call_command("seed")


@pytest.fixture
def usta(seeded):
    user = User.objects.create_user("+998901234567", role=User.Role.USTA)
    usta = Usta.objects.create(
        user=user,
        first_name="Jasur",
        last_name="Karimov",
        region="Toshkent viloyati",
        district="Zangiota",
        referral_code="JASUR-4821",
        level=Level.objects.get(position=1),
    )
    Wallet.objects.create(usta=usta)
    return usta
