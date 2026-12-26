import itertools
import threading
import uuid
from contextlib import contextmanager
from unittest.mock import patch

import pytest
from django.core.cache import cache
from django.core.management import call_command
from django.db import connection
from django.test import Client
from django.utils import timezone

from modules.catalog.models import ProductCategory
from modules.crm.services import create_usta
from modules.identity.models import User

PASSWORD = "test-parol-123"


@pytest.fixture(autouse=True)
def isolated_settings(settings, tmp_path):
    """Testlar ishlab turgan Redis va rasmlar papkasiga tegmaydi."""
    settings.CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
    settings.CELERY_TASK_ALWAYS_EAGER = True
    settings.STAFF_TOTP_REQUIRED = False
    settings.DEBUG = True
    settings.GATEWAY_KEY = ""
    settings.MEDIA_ROOT = tmp_path
    cache.clear()


@pytest.fixture
def seeded(db):
    call_command("seed")


@pytest.fixture
def make_usta(seeded):
    phones = itertools.count(901234567)

    def make(first_name="Jasur", last_name="Karimov", **fields):
        profile = {"region": "Toshkent viloyati", "district": "Zangiota"} | fields
        phone = f"+998{next(phones)}"
        return create_usta(phone=phone, first_name=first_name, last_name=last_name, **profile)

    return make


@pytest.fixture
def usta(make_usta):
    return make_usta()


@pytest.fixture
def operator(seeded):
    return User.objects.create_user("+998907654321", PASSWORD, role=User.Role.OPERATOR)


@pytest.fixture
def admin(seeded):
    return User.objects.create_user("+998907654322", PASSWORD, role=User.Role.ADMIN)


class Api:
    """Bitta foydalanuvchi nomidan so'rovlar. Kutilgan holat kodi darhol tekshiriladi."""

    def __init__(self, user=None):
        self.client = Client()
        if user:
            self.client.force_login(user)

    def _send(self, method, path, body=None, status=200, key=None):
        headers = {"Idempotency-Key": key or str(uuid.uuid4())}
        response = getattr(self.client, method)(
            f"/api/v1{path}", body, content_type="application/json", headers=headers
        )
        assert response.status_code == status, response.content.decode()
        return response.json() if response.content else None

    def get(self, path, status=200):
        response = self.client.get(f"/api/v1{path}")
        assert response.status_code == status, response.content.decode()
        return response.json()

    def post(self, path, body=None, **kwargs):
        return self._send("post", path, {} if body is None else body, **kwargs)

    def patch(self, path, body, **kwargs):
        return self._send("patch", path, body, **kwargs)

    def put(self, path, body, **kwargs):
        return self._send("put", path, body, **kwargs)

    def error(self, method, path, body=None, status=409, **kwargs):
        return getattr(self, method)(path, body, status=status, **kwargs)["error"]["code"]


@pytest.fixture
def usta_api(usta):
    return Api(usta.user)


@pytest.fixture
def operator_api(operator):
    return Api(operator)


@pytest.fixture
def admin_api(admin):
    return Api(admin)


def request_code(phone, api=None):
    """Kirish kodini so'raydi. SMS ham, bot ham sozlanmagani uchun kod `dev_code` da keladi."""
    return (api or Api()).post("/auth/otp/request", {"phone": phone})


def enter_code(answer, code=None, api=None, status=200):
    """Kod bilan kiradi. Xato kutilsa, `error` ichini qaytaradi."""
    body = {"request_id": answer["request_id"], "code": code or answer["dev_code"]}
    result = (api or Api()).post("/auth/otp/verify", body, status=status)
    return result if status == 200 else result["error"]


@pytest.fixture
def make_order(operator_api):
    """Zakazni API orqali yaratadi va so'ralgan holatgacha olib boradi."""
    phones = itertools.count(911000000)

    def make(amount=10_000_000, category="profnastil", done=True, **fields):
        body = {
            "client_phone": f"+998{next(phones)}",
            "client_name": "Mijoz",
            "document_ref": "SH-1",
            "items": [
                {
                    "category_id": str(ProductCategory.objects.get(code=category).pk),
                    "title": "Profnastil",
                    "quantity": "10",
                    "unit": "m2",
                    "amount": amount,
                }
            ],
        } | fields
        order = operator_api.post("/staff/orders", body)
        if done:
            finish(operator_api, order)
            order = operator_api.get(f"/staff/orders/{order['id']}")
        return order

    return make


def finish(api, order):
    for status in ("confirmed", "in_production", "completed"):
        api.post(f"/staff/orders/{order['id']}/transition", {"status": status})
    pay(api, order, order["total_amount"])


def pay(api, order, amount, **kwargs):
    body = {"amount": amount, "method": "cash"}
    return api.post(f"/staff/orders/{order['id']}/payments", body, **kwargs)


@contextmanager
def clock(moment):
    """Jurnallarni keyin o'zgartirib bo'lmaydi, shuning uchun yozuv "o'sha paytda" yaratiladi."""
    with patch.object(timezone, "now", lambda: moment):
        yield


@pytest.fixture
def grant(admin_api):
    """Admin ustaga coin beradi."""

    def run(usta, amount, reason="Savdo uchun", **kwargs):
        body = {"amount": amount, "reason": reason}
        return admin_api.post(f"/staff/ustas/{usta.pk}/coin-grants", body, **kwargs)

    return run


def run_together(actions):
    """Amallarni bir vaqtda boshlaydi: natijalar, HTTP javob bo'lsa holat kodlari qaytadi."""
    barrier, results = threading.Barrier(len(actions)), []

    def run(action):
        try:
            barrier.wait()
            result = action()
            results.append(getattr(result, "status_code", result))
        finally:
            connection.close()

    threads = [threading.Thread(target=run, args=(action,)) for action in actions]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    return results
