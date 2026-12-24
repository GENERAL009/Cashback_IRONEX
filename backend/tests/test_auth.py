import logging
import re

import pytest
from django.core.cache import cache

from modules.core import crypto
from modules.identity import totp
from modules.identity.models import User
from tests.conftest import PASSWORD, Api


@pytest.fixture
def sms(monkeypatch):
    sent = []
    monkeypatch.setattr(
        "modules.notifications.channels.send_sms", lambda phone, text: sent.append((phone, text))
    )
    return sent


def test_usta_logs_in_with_code(usta, sms):
    api = Api()
    api.post("/auth/otp/request", {"phone": "90 123 45 67"})
    phone, text = sms[0]
    assert phone == usta.user.phone
    code = re.search(r"\d{6}", text).group()

    wrong = f"{(int(code) + 1) % 1_000_000:06d}"
    body = {"phone": phone, "code": wrong}
    assert api.error("post", "/auth/otp/verify", body, status=401) == "invalid_code"
    assert api.post("/auth/otp/verify", {"phone": phone, "code": code})["role"] == "usta"
    assert api.get("/usta/me")["name"] == "Jasur Karimov"
    # Kod bir martalik
    body = {"phone": phone, "code": code}
    assert Api().error("post", "/auth/otp/verify", body, status=401) == "invalid_code"


def test_dev_code_only_in_debug(usta, sms, settings):
    body = {"phone": usta.user.phone}
    code = Api().post("/auth/otp/request", body)["dev_code"]
    assert code in sms[0][1]
    assert Api().post("/auth/otp/verify", body | {"code": code})["role"] == "usta"
    assert Api().post("/auth/otp/request", {"phone": "+998939999999"})["dev_code"] is None

    cache.clear()
    settings.DEBUG = False
    assert Api().post("/auth/otp/request", body)["dev_code"] is None
    assert len(sms) == 2


def test_unknown_phone_gets_same_answer(usta, operator, sms, settings):
    settings.DEBUG = False
    known = Api().post("/auth/otp/request", {"phone": usta.user.phone})
    assert Api().post("/auth/otp/request", {"phone": "+998939999999"}) == known
    # Xodim SMS kod bilan kira olmaydi
    assert Api().post("/auth/otp/request", {"phone": operator.phone}) == known
    assert len(sms) == 1


def test_otp_limits(usta, sms):
    api, phone = Api(), usta.user.phone
    api.post("/auth/otp/request", {"phone": phone})
    body = {"phone": phone}
    assert api.error("post", "/auth/otp/request", body, status=429) == "too_many_requests"
    code = re.search(r"\d{6}", sms[0][1]).group()
    wrong = "000000" if code != "000000" else "111111"
    for _ in range(5):
        api.post("/auth/otp/verify", {"phone": phone, "code": wrong}, status=401)
    # Beshinchi xatodan keyin to'g'ri kod ham ishlamaydi
    api.post("/auth/otp/verify", {"phone": phone, "code": code}, status=429)
    assert cache.get(f"otp:{phone}") is None


def test_blocked_usta_cannot_log_in(usta, sms, admin_api):
    admin_api.post(f"/staff/ustas/{usta.pk}/block", {"reason": "Soxta zakaz"})
    Api().post("/auth/otp/request", {"phone": usta.user.phone})
    assert sms == []


def test_totp_rfc_vector():
    """RFC 6238 ilovasidagi namuna (SHA1, 59-soniya)."""
    secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"
    assert totp.code_at(secret, 59 // 30) == "287082"


def test_totp_setup_and_login(operator, operator_api):
    setup = operator_api.post("/auth/totp/setup")
    assert setup["otpauth_url"].startswith("otpauth://totp/IRONEX:")
    step = totp.matching_step(setup["secret"], "x" * 6)
    assert step is None
    import time

    now = int(time.time() // 30)
    body = {"code": totp.code_at(setup["secret"], now)}
    assert operator_api.post("/auth/totp/confirm", body)["totp_enabled"] is True
    operator.refresh_from_db()
    assert setup["secret"] not in operator.totp_secret
    assert crypto.decrypt(operator.totp_secret) == setup["secret"]

    login = {"phone": operator.phone, "password": PASSWORD}
    assert Api().error("post", "/auth/staff/login", login, status=401) == "totp_required"
    # Ishlatilgan kod qayta o'tmaydi
    used = login | {"totp_code": body["code"]}
    assert Api().error("post", "/auth/staff/login", used, status=401) == "invalid_totp"
    fresh = login | {"totp_code": totp.code_at(setup["secret"], now + 1)}
    assert Api().post("/auth/staff/login", fresh)["role"] == "operator"


def test_totp_can_be_mandatory(operator_api, settings):
    settings.STAFF_TOTP_REQUIRED = True
    error = operator_api.get("/staff/applications", status=403)["error"]
    assert error["code"] == "totp_setup_required"
    operator_api.post("/auth/totp/setup")  # ulash sahifasi ochiq qoladi


def test_password_guessing_is_limited(operator):
    body = {"phone": operator.phone, "password": "xato"}
    for _ in range(10):
        Api().post("/auth/staff/login", body, status=401)
    Api().post("/auth/staff/login", body | {"password": PASSWORD}, status=429)


def test_admin_manages_staff(admin, admin_api, operator_api):
    body = {
        "phone": "+998935554433",
        "full_name": "Olim Aliyev",
        "role": "operator",
        "password": "yangi-parol",
    }
    operator_api.post("/staff/users", body, status=403)
    user = admin_api.post("/staff/users", body)
    assert admin_api.error("post", "/staff/users", body) == "phone_exists"

    new_api = Api()
    login = {"phone": body["phone"], "password": body["password"]}
    new_api.post("/auth/staff/login", login)
    admin_api.patch(f"/staff/users/{user['id']}", {"status": "blocked"})
    new_api.get("/auth/me", status=401)
    me = {"role": "operator"}
    assert admin_api.error("patch", f"/staff/users/{admin.pk}", me) == "cannot_change_self"
    actions = [row["action"] for row in admin_api.get("/staff/audit-log?action=user.")["items"]]
    assert actions == ["user.updated", "user.created"]
    assert "yangi-parol" not in str(admin_api.get("/staff/audit-log"))


def test_password_change_closes_other_sessions(operator, operator_api):
    other = Api(operator)
    body = {"old_password": PASSWORD, "new_password": "boshqa-parol"}
    operator_api.post("/auth/password", body)
    operator_api.get("/auth/me")
    other.get("/auth/me", status=401)


def test_encryption():
    token = crypto.encrypt("123456")
    assert crypto.decrypt(token) == "123456"
    assert crypto.encrypt("123456") != token
    changed = ("A" if token[0] != "A" else "B") + token[1:]
    assert crypto.decrypt(changed) is None
    assert crypto.decrypt("buzilgan") is None


def test_sms_code_is_not_logged_in_production(settings, usta, caplog):
    settings.DEBUG = False
    from modules.notifications import channels

    with caplog.at_level(logging.INFO), pytest.raises(RuntimeError):
        channels.send_sms(usta.user.phone, "kod 123456")
    assert "123456" not in caplog.text


def test_usta_role_is_not_staff_user(admin_api, usta):
    assert User.objects.filter(role="usta").exists()
    admin_api.patch(f"/staff/users/{usta.user.pk}", {"role": "admin"}, status=404)
