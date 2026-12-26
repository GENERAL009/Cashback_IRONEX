"""Usta kirishi: SMS kod, uning muddati va limitlari (docs 3.4)."""

import re
from datetime import timedelta

import pytest
from django.utils import timezone

from modules.identity.models import LoginCode
from modules.identity.tasks import clean_login_codes
from modules.notifications import sms
from modules.notifications.models import SmsMessage
from tests.conftest import Api, enter_code, request_code, run_together

PHONE = "+998901112233"
REQUEST = "/auth/otp/request"


@pytest.fixture
def online(seeded, settings, monkeypatch):
    """SIM kartali telefon ulangan."""
    settings.GATEWAY_KEY = "k" * 32
    monkeypatch.setattr(sms, "is_online", lambda: True)


def age(seconds):
    """Hamma kodlarni shuncha soniyaga eskirtiradi."""
    for login_code in LoginCode.objects.all():
        login_code.created_at -= timedelta(seconds=seconds)
        login_code.expires_at -= timedelta(seconds=seconds)
        login_code.save()


def refuse(phone=PHONE, status=429, **headers):
    body = {"phone": phone}
    return Api().post(REQUEST, body, status=status, **headers)["error"]


def test_usta_logs_in_with_sms_code(online, usta):
    api = Api()
    answer = api.post(REQUEST, {"phone": "90 123 45 67"})
    message = SmsMessage.objects.get()
    code = message.body.removeprefix("IRONEX saytiga kirish: ")
    assert re.fullmatch("[A-HJ-NP-Z]{2}[0-9]{3}", code)
    assert (message.phone, message.status) == (usta.user.phone, "queued")
    request_id = answer.pop("request_id")
    assert answer == {
        "sms_status": "queued",
        "expires_in": 180,
        "resend_in": 60,
        "telegram_url": None,
        "telegram_in": 120,
        "dev_code": None,
    }
    assert code not in LoginCode.objects.get().code_hash
    status = Api().get(f"/auth/otp/{request_id}")
    assert (status["sms_status"], status["telegram_sent"]) == ("queued", False)
    assert 175 < status["expires_in"] <= 180

    answer["request_id"] = request_id
    assert enter_code(answer, f" {code.lower()} ", api)["role"] == "usta"
    assert api.get("/usta/me")["name"] == "Jasur Karimov"
    # Ishlatilgan kod ikkinchi marta o'tmaydi
    assert enter_code(answer, code, status=400)["code"] == "code_expired"
    assert Api().get(f"/auth/otp/{request_id}")["expires_in"] == 0


def test_wrong_code_is_limited(usta):
    answer = request_code(usta.user.phone)
    for left in (4, 3, 2, 1):
        error = enter_code(answer, "AA000", status=400)
        assert (error["code"], error["attempts_left"]) == ("invalid_code", left)
    assert enter_code(answer, "AA000", status=400)["code"] == "too_many_attempts"
    assert enter_code(answer, status=400)["code"] == "too_many_attempts"


def test_code_expires(usta):
    answer = request_code(usta.user.phone)
    age(181)
    assert enter_code(answer, status=400)["code"] == "code_expired"


def test_new_code_replaces_old(online):
    first = request_code(PHONE)
    error = refuse()
    assert error["code"] == "too_many_requests"
    assert 0 < error["retry_after"] <= 61
    age(61)
    request_code(PHONE)
    assert enter_code(first, "AA000", status=400)["code"] == "code_expired"
    # Yuborilmagan eski SMS ham bekor bo'ladi
    statuses = SmsMessage.objects.order_by("created_at").values_list("status", "body")
    assert statuses[0] == ("expired", "")
    assert statuses[1][0] == "queued"


def test_hourly_limits(seeded):
    for _ in range(5):
        request_code(PHONE)
        age(61)
    # Eng eski kod bir soatlik bo'lguncha kutiladi
    assert 3000 < refuse()["retry_after"] <= 3600 - 5 * 61 + 1
    for number in range(15):
        request_code(f"+9989022200{number:02}")
    assert refuse("+998902220099")["code"] == "too_many_requests"
    age(3600)
    request_code(PHONE)


@pytest.mark.django_db(transaction=True)
def test_parallel_requests_send_one_sms(online):
    def send():
        return Api().client.post(
            f"/api/v1{REQUEST}", {"phone": PHONE}, content_type="application/json"
        )

    assert sorted(run_together([send] * 4)) == [200, 429, 429, 429]
    assert SmsMessage.objects.count() == 1


@pytest.mark.django_db(transaction=True)
def test_code_works_once_in_parallel(usta):
    answer = request_code(usta.user.phone)
    body = {"request_id": answer["request_id"], "code": answer["dev_code"]}

    def send():
        return Api().client.post("/api/v1/auth/otp/verify", body, content_type="application/json")

    assert sorted(run_together([send] * 4)) == [200, 400, 400, 400]


def test_no_sms_when_gateway_is_offline(seeded, settings):
    settings.GATEWAY_KEY = "k" * 32
    assert refuse(status=503)["code"] == "gateway_offline"


def test_daily_sms_limit(online, admin_api):
    settings = {"sms_daily_limit": 1, "sms_text": "Kod {code}. IRONEX"}
    assert admin_api.patch("/staff/settings", settings).items() >= settings.items()
    request_code(PHONE)
    assert re.fullmatch(r"Kod \w{5}\. IRONEX", SmsMessage.objects.get().body)
    assert refuse("+998902220000", status=503)["code"] == "gateway_offline"


@pytest.mark.parametrize("text", ["IRONEX kodi", "{code} {code}", "{code} {0}", "Код {code}"])
def test_wrong_sms_text(admin_api, text):
    admin_api.patch("/staff/settings", {"sms_text": text}, status=422)


def test_code_is_not_for_everyone(usta, operator, admin_api):
    # Xodimning paroli va autentifikatori SMS kod bilan chetlab o'tilmaydi
    answer = request_code(operator.phone)
    assert enter_code(answer, status=403)["code"] == "password_required"
    admin_api.post(f"/staff/ustas/{usta.pk}/block", {"reason": "Soxta zakaz"})
    assert enter_code(request_code(usta.user.phone), status=403)["code"] == "blocked"


def test_unknown_request(seeded):
    answer = {"request_id": "0190a5b4-0000-7000-8000-000000000000"}
    Api().get(f"/auth/otp/{answer['request_id']}", status=404)
    assert enter_code(answer, "AA000", status=400)["code"] == "code_expired"
    Api().post(REQUEST, {"phone": "123"}, status=422)


def test_old_codes_are_cleaned(online):
    request_code(PHONE)
    SmsMessage.objects.update(expires_at=timezone.now())
    clean_login_codes()
    message = SmsMessage.objects.get()
    assert (message.status, message.body) == ("expired", "")
    week_ago = timezone.now() - timedelta(days=8)
    SmsMessage.objects.update(created_at=week_ago)
    LoginCode.objects.update(created_at=week_ago)
    clean_login_codes()
    assert not SmsMessage.objects.exists()
    assert not LoginCode.objects.exists()
