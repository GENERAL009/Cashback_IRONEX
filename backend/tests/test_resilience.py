"""Parallel so'rovlar va Redis o'chgan holat."""

from datetime import timedelta

import pytest
from django.utils import timezone

from modules.loyalty.models import CashbackAccrual
from modules.loyalty.tasks import release_due_cashbacks
from modules.rewards.models import Gift
from tests.conftest import PASSWORD, Api, run_together
from tests.test_applications import FORM


@pytest.mark.django_db(transaction=True)
def test_same_value_created_in_parallel(admin, usta):
    """Ikkinchi so'rov 500 emas, 409 oladi."""
    now = timezone.now()
    requests = {
        "/staff/promocodes": {
            "code": "BAHOR2027",
            "type": "coin",
            "value": 1000,
            "valid_from": now.isoformat(),
            "valid_to": (now + timedelta(days=5)).isoformat(),
            "max_total": 10,
        },
        "/staff/users": {
            "phone": "+998909998877",
            "full_name": "Yangi Operator",
            "role": "operator",
            "password": "parol-parol-1",
        },
        "/staff/categories": {"code": "yangi-tur", "name": "Yangi tur"},
    }
    for path, body in requests.items():
        apis = [Api(admin) for _ in range(4)]
        actions = [
            lambda api=api, path=path, body=body: api.client.post(
                f"/api/v1{path}", body, content_type="application/json"
            )
            for api in apis
        ]
        assert sorted(run_together(actions)) == [200, 409, 409, 409], path


@pytest.fixture
def no_redis(settings):
    settings.CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.redis.RedisCache",
            "LOCATION": "redis://127.0.0.1:1/0",
        }
    }


def test_business_works_without_redis(usta, usta_api, operator_api, make_order, no_redis):
    """docs/08-mvp-reja.md, 8.1: Redis o'chdi, zakaz va cashback saqlanadi."""
    order = make_order(usta)
    CashbackAccrual.objects.update(release_at=timezone.now())
    release_due_cashbacks()
    assert operator_api.get(f"/staff/orders/{order['id']}")["cashback_status"] == "available"
    assert usta_api.get("/usta/me")["coin_balance"] == 200_000
    gift = Gift.objects.create(name="Etik", coin_price=100, stock=1)
    usta_api.post(f"/usta/gifts/{gift.pk}/buy")
    assert usta_api.get("/usta/leaderboard")["me"]["rank"] == 1

    # Mijoz va ariza yo'qolmaydi, raqam borligi ham bilinmaydi
    lead = {"client_name": "Mijoz", "client_phone": "+998971112233", "client_consent": True}
    usta_api.post("/usta/leads", lead)
    for phone in ("+998901112233", usta.user.phone):
        body = FORM | {"phone": phone, "channel": "phone"}
        assert Api().post("/public/applications", body)["status"] == "new"


def test_secrets_wait_for_redis(usta, usta_api, operator, no_redis):
    """Urinishlar sanalmasa, kod va parolni terib topish mumkin bo'lardi."""
    for api, path, body in (
        (Api(), "/auth/otp/request", {"phone": usta.user.phone}),
        (Api(), "/auth/staff/login", {"phone": operator.phone, "password": PASSWORD}),
        (Api(), "/auth/telegram/verify", {"token": "a"}),
        (usta_api, "/usta/promocodes/redeem", {"code": "BAHOR"}),
    ):
        assert api.error("post", path, body, status=503) == "service_unavailable"
