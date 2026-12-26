"""Parallel so'rovlar va Redis o'chgan holat."""

from datetime import timedelta

import pytest
from django.utils import timezone

from modules.rewards.models import Gift
from tests.conftest import PASSWORD, Api, run_together
from tests.test_applications import FORM
from tests.test_orders import LEAD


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


def test_business_works_without_redis(usta, usta_api, operator_api, make_order, grant, no_redis):
    """docs/08-mvp-reja.md, 8.1: Redis o'chdi, zakaz va coin saqlanadi."""
    order = make_order()
    assert operator_api.get(f"/staff/orders/{order['id']}")["status"] == "completed"
    grant(usta, 200_000)
    assert usta_api.get("/usta/me")["coin_balance"] == 200_000
    gift = Gift.objects.create(name="Etik", coin_price=100, stock=1)
    usta_api.post(f"/usta/gifts/{gift.pk}/buy")
    assert usta_api.get("/usta/leaderboard")["me"]["rank"] == 1

    # So'rov va ariza yo'qolmaydi, raqam borligi ham bilinmaydi
    Api().post("/public/leads", LEAD)
    for phone in ("+998901112233", usta.user.phone):
        body = FORM | {"phone": phone}
        assert Api().post("/public/applications", body)["status"] == "new"


def test_secrets_wait_for_redis(usta, usta_api, no_redis):
    """Urinishlar sanalmasa, kod va parolni terib topish mumkin bo'lardi."""
    for api, path, body in (
        (Api(), "/auth/login", {"phone": usta.user.phone, "password": PASSWORD}),
        (Api(), "/auth/otp/request", {"phone": usta.user.phone}),
        (Api(), "/auth/otp/verify", {"request_id": str(usta.pk), "code": "AA000"}),
        (usta_api, "/usta/promocodes/redeem", {"code": "BAHOR"}),
    ):
        assert api.error("post", path, body, status=503) == "service_unavailable"
    assert Api().get("/health")["gateway_online"] is False
