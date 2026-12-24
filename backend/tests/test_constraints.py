from datetime import timedelta

import pytest
from django.db import IntegrityError, transaction
from django.utils import timezone

from modules.applications.models import Application
from modules.crm.models import Client, ClientAttribution


def test_client_belongs_to_one_usta_at_a_time(usta):
    now = timezone.now()
    client = Client.objects.create(phone="+998911112233", full_name="Mijoz")
    end = now + timedelta(days=180)
    ClientAttribution.objects.create(client=client, usta=usta, starts_at=now, ends_at=end)

    with pytest.raises(IntegrityError), transaction.atomic():
        ClientAttribution.objects.create(
            client=client, usta=usta, starts_at=now + timedelta(days=10), ends_at=end
        )
    # Muddat tugagach, qayta biriktirsa bo'ladi
    ClientAttribution.objects.create(
        client=client, usta=usta, starts_at=end, ends_at=end + timedelta(days=180)
    )


def test_one_active_application_per_phone(db):
    data = {
        "first_name": "Jasur",
        "last_name": "Karimov",
        "phone": "+998901234567",
        "channel": "phone",
        "consent_at": timezone.now(),
    }
    Application.objects.create(**data, status="rejected")
    Application.objects.create(**data, status="new")
    with pytest.raises(IntegrityError), transaction.atomic():
        Application.objects.create(**data, status="in_review")
