from modules.core import crypto
from modules.identity import totp
from modules.identity.models import User
from tests.conftest import PASSWORD, Api


def log_in(user, password=PASSWORD, **fields):
    return {"phone": user.phone, "password": password} | fields


def test_staff_logs_in_with_password(operator, usta):
    api = Api()
    wrong = log_in(operator, "xato-parol")
    assert api.error("post", "/auth/login", wrong, status=401) == "invalid_credentials"
    unknown = {"phone": "+998939999999", "password": PASSWORD}
    assert api.error("post", "/auth/login", unknown, status=401) == "invalid_credentials"
    # Ustada parol yo'q, u kod bilan kiradi
    assert api.error("post", "/auth/login", log_in(usta.user), status=401) == "invalid_credentials"
    # Telefon istalgan ko'rinishda yoziladi
    body = log_in(operator, phone="90 765 43 21")
    assert api.post("/auth/login", body)["role"] == "operator"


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
    assert Api().error("post", "/auth/login", login, status=401) == "totp_required"
    # Ishlatilgan kod qayta o'tmaydi
    used = login | {"totp_code": body["code"]}
    assert Api().error("post", "/auth/login", used, status=401) == "invalid_totp"
    fresh = login | {"totp_code": totp.code_at(setup["secret"], now + 1)}
    assert Api().post("/auth/login", fresh)["role"] == "operator"


def test_totp_can_be_mandatory(operator_api, settings):
    settings.STAFF_TOTP_REQUIRED = True
    error = operator_api.get("/staff/applications", status=403)["error"]
    assert error["code"] == "totp_setup_required"
    operator_api.post("/auth/totp/setup")  # ulash sahifasi ochiq qoladi


def test_password_guessing_is_limited(operator):
    body = {"phone": operator.phone, "password": "xato"}
    for _ in range(10):
        Api().post("/auth/login", body, status=401)
    Api().post("/auth/login", body | {"password": PASSWORD}, status=429)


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
    new_api.post("/auth/login", login)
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


def test_usta_role_is_not_staff_user(admin_api, usta):
    assert User.objects.filter(role="usta").exists()
    admin_api.patch(f"/staff/users/{usta.user.pk}", {"role": "admin"}, status=404)
