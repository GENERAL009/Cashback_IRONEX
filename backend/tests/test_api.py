from django.test import Client

from modules.identity.models import User
from tests.conftest import PASSWORD


def login(client, phone, password=PASSWORD, **extra):
    return client.post(
        "/api/v1/auth/login",
        {"phone": phone, "password": password},
        content_type="application/json",
        **extra,
    )


def test_health(client, db):
    assert client.get("/api/v1/health").json() == {
        "status": "ok",
        "gateway_online": False,
    }


def test_anonymous_gets_401_in_common_format(client, db):
    response = client.get("/api/v1/staff/applications")
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "unauthenticated"


def test_operator_logs_in_and_out(client, operator):
    assert login(client, operator.phone).status_code == 200
    assert client.get("/api/v1/auth/me").json()["role"] == "operator"
    levels = client.get("/api/v1/staff/levels").json()
    assert [(level["name"], level["min_coins"]) for level in levels] == [
        ("Bronza", 0),
        ("Kumush", 1_000_000),
        ("Oltin", 3_000_000),
        ("Platina", 6_000_000),
    ]
    assert client.post("/api/v1/auth/logout").status_code == 204
    assert client.get("/api/v1/auth/me").status_code == 401


def test_wrong_password(client, operator):
    assert login(client, operator.phone, "xato").json()["error"]["code"] == "invalid_credentials"


def test_login_requires_csrf(operator):
    client = Client(enforce_csrf_checks=True)
    assert login(client, operator.phone).status_code == 403
    token = client.get("/api/v1/auth/csrf").json()["csrf_token"]
    assert login(client, operator.phone, headers={"X-CSRFToken": token}).status_code == 200


def test_roles_are_enforced(client, usta):
    client.force_login(usta.user)
    assert client.get("/api/v1/usta/levels").status_code == 200
    assert client.get("/api/v1/staff/levels").status_code == 403


def test_blocked_user_loses_access(client, operator):
    login(client, operator.phone)
    User.objects.filter(pk=operator.pk).update(status=User.Status.BLOCKED)
    assert client.get("/api/v1/auth/me").status_code == 401


def test_validation_error_format(client, db):
    response = client.post("/api/v1/auth/login", {}, content_type="application/json")
    assert response.status_code == 422
    assert "phone" in str(response.json()["error"]["fields"])
