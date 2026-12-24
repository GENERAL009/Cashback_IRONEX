from datetime import datetime

import pytest
from django.core.management import call_command
from django.utils import timezone

from config.api import api
from modules.backoffice.demo.builder import DemoBuilder, clock
from modules.backoffice.demo.data import USTAS
from modules.backoffice.services import dashboard
from modules.core.services import get_setting
from modules.core.timeutils import month_start
from modules.crm.models import Lead, SalesOrder, Usta
from modules.crm.services import usta_queryset
from modules.identity.models import User
from modules.leaderboard.services import compute
from modules.loyalty.services import find_wallet_mismatches
from modules.notifications import services as notifications
from modules.notifications.models import OutboxEvent
from modules.rewards.models import GiftClaim
from tests.conftest import Api


def test_dashboard(usta, make_order, operator_api):
    make_order(usta, amount=60_000_000)
    make_order(amount=5_000_000)
    data = operator_api.get("/staff/dashboard")
    assert data["pending"]["cashbacks"] == 1
    assert data["month"]["sales_amount"] == 65_000_000
    assert data["month"]["usta_sales_amount"] == 60_000_000
    assert len(data["sales_by_month"]) == 12
    assert data["sales_by_month"][-1] == {
        "month": f"{timezone.localdate():%Y-%m}",
        "amount": 65_000_000,
        "usta_amount": 60_000_000,
        "orders": 2,
    }
    top = data["top_ustas"][0]
    assert (top["name"], top["orders_count"], top["level"]) == ("Jasur Karimov", 1, "Bronza")


def test_statistics(usta, make_order, operator_api, release):
    release(make_order(usta))
    make_order(category="stellaj", amount=1_000_000)
    data = operator_api.get("/staff/statistics")
    assert data["sales"]["average_order"] == 5_500_000
    assert [row["name"] for row in data["sales_by_category"]] == ["Profnastil", "Stellaj"]
    assert data["sales_by_day"][0]["orders"] == 2
    assert data["coins"] == {"cashback": 200_000}
    assert data["sales_by_region"][0]["region"] == "Toshkent viloyati"
    operator_api.get("/staff/statistics?date_from=2027-02-01&date_to=2027-01-01", status=422)


def test_usta_list(usta, make_usta, make_order, operator_api):
    make_usta("Olim", "Aliyev", region="Samarqand")
    make_order(usta)
    top = operator_api.get("/staff/ustas?ordering=-sales_amount")["items"][0]
    assert (top["first_name"], top["sales_amount"], top["coin_pending"]) == (
        "Jasur",
        10_000_000,
        200_000,
    )
    assert operator_api.get("/staff/ustas?search=olim aliyev")["count"] == 1
    assert operator_api.get("/staff/ustas?region=Samarqand")["count"] == 1
    detail = operator_api.get(f"/staff/ustas/{usta.pk}")
    assert (detail["clients_count"], detail["rate_bps"]) == (1, 200)


def test_settings(admin_api, operator_api, usta, make_order):
    body = {"cashback_hold_days": 3, "operator_approval_limit": 100}
    operator_api.patch("/staff/settings", body, status=403)
    assert admin_api.patch("/staff/settings", body)["cashback_hold_days"] == 3
    assert get_setting("client_attribution_days") == 180
    assert make_order(usta)["cashback_status"] == "needs_approval"
    admin_api.patch("/staff/settings", {"max_rate_bps": 9_000}, status=422)
    log = admin_api.get("/staff/audit-log?action=setting.")["items"]
    assert {"cashback_hold_days": 7} in [row["before"] for row in log]


def test_failed_messages_can_be_retried(admin_api, monkeypatch):
    event = notifications.publish("yoq.voqea")
    OutboxEvent.objects.filter(pk=event.pk).update(status="failed", attempts=8)
    assert admin_api.get("/staff/messages/failed")["count"] == 1
    assert admin_api.post("/staff/messages/failed/retry") == {"retried": 1}


def test_categories(admin_api, operator_api):
    assert [c["code"] for c in operator_api.get("/staff/categories")][0] == "profnastil"
    admin_api.post("/staff/categories", {"code": "cherepitsa", "name": "Cherepitsa"})
    body = {"code": "cherepitsa", "name": "Yana"}
    assert admin_api.error("post", "/staff/categories", body) == "category_exists"


def test_openapi_is_complete(client, db):
    """Har endpoint sxemada tavsiflangan, frontend tiplari shundan yaratiladi."""
    schema = client.get("/api/v1/openapi.json").json()
    operations = [op for path in schema["paths"].values() for op in path.values()]
    assert len({op["operationId"] for op in operations}) == len(operations)
    for operation in operations:
        assert any(code in operation["responses"] for code in ("200", "204", 200, 204))


def test_audit_keeps_ip(admin, admin_api, make_order):
    make_order(done=False)
    admin_api.client.patch(
        "/api/v1/staff/settings",
        {"new_usta_days": 10},
        content_type="application/json",
        headers={"X-Forwarded-For": "1.1.1.1, 10.0.0.7"},
    )
    row = Api(admin).get("/staff/audit-log?action=setting.")["items"][0]
    assert row["ip"] == "10.0.0.7"
    assert SalesOrder.objects.count() == 1


def test_audit_has_readable_names(usta, admin_api, make_order):
    order = make_order(usta)
    admin_api.post(f"/staff/ustas/{usta.pk}/block", {"reason": "Tekshiruv"})
    log = admin_api.get("/staff/audit-log?limit=100")["items"]
    labels = {row["action"]: row["object_label"] for row in log}
    assert labels["order.created"] == labels["order.payment_added"] == order["number"]
    assert labels["user.blocked"] == "Jasur Karimov"


def _operations():
    for _, router in api._routers:
        for view in router.path_operations.values():
            yield from view.operations


def test_schema_names_do_not_collide(client, db):
    """Ninja har endpoint sxemasini alohida yig'adi: bir xil nomli enumlar bir-birini bosmasin."""
    components = client.get("/api/v1/openapi.json").json()["components"]["schemas"]
    for operation in _operations():
        models = [(model, True) for model in operation.models]
        models += [(m, False) for m in operation.response_models.values() if isinstance(m, type)]
        for model, by_alias in models:
            schema = model.model_json_schema(by_alias=by_alias)
            for name, definition in schema.get("$defs", {}).items():
                published = components.get(name)
                if published is None:
                    continue
                where = f"{operation.path}: {name}"
                assert published.get("enum") == definition.get("enum"), where
                assert published.get("properties", {}).keys() == (
                    definition.get("properties", {}).keys()
                ), where
    assert components["LeadStatus"]["enum"] == Lead.Status.values
    assert components["ClaimSource"]["enum"] == GiftClaim.Source.values


# --- Namuna ma'lumot ----------------------------------------------------------------------


def check_demo(now):
    """Mijoz tasdiqlagan rasmlardagi raqamlar."""
    with clock(now):
        ustas = {str(usta): usta for usta in usta_queryset()}
        ranks = {row["full_name"]: row for row in compute(month_start(timezone.localdate()))}
        for row in USTAS:
            usta = ustas[row.name]
            assert (usta.ball, usta.coin_balance) == (row.ball, row.balance), row.name
            if usta.user.is_active:
                assert ranks[row.name]["ball"] == row.month_ball, row.name
        jasur = ustas["Jasur Karimov"]
        assert (jasur.coin_pending, jasur.level.name) == (600_000, "Kumush")
        assert ranks["Jasur Karimov"]["rank"] == 4
        pending = dashboard()["pending"]
    assert (pending["applications"], pending["cashbacks"], pending["gift_claims"]) == (12, 3, 5)
    assert find_wallet_mismatches() == []
    assert not OutboxEvent.objects.exists()


def test_demo_data(seeded, settings):
    settings.DEMO_DATA = False
    call_command("seed_demo", auto=True)
    assert not Usta.objects.exists()
    settings.DEMO_DATA = True
    call_command("seed_demo", auto=True)
    check_demo(timezone.now())
    orders = SalesOrder.objects.count()
    call_command("seed_demo", auto=True)  # ikkinchi marta hech narsa qo'shmaydi
    assert SalesOrder.objects.count() == orders

    jasur = Api(User.objects.get(phone="+998901234567"))
    ready = jasur.get("/usta/gift-claims?status=ready")["items"][0]
    assert (ready["gift_name"], ready["pickup_code"]) == ("Elektr choynak", "482916")
    assert ready["pickup_address"] == "IRONEX ofisi"
    olim = jasur.get("/usta/leads?search=Olim")["items"][0]
    assert (olim["status"], olim["order"]["cashback_amount"]) == ("completed", 600_000)
    assert jasur.get("/usta/notifications")["unread_count"] == 2
    assert jasur.get("/usta/me")["spins_available"] == 1


@pytest.mark.parametrize("day", ["2027-01-01T00:03", "2027-02-28T08:00"])
def test_demo_data_on_any_day(seeded, day):
    """Oyning istalgan kunida ishga tushirilsa ham raqamlar bir xil chiqadi."""
    now = timezone.make_aware(datetime.fromisoformat(day))
    DemoBuilder(now).build()
    check_demo(now)


def test_demo_failure_does_not_stop_startup(seeded, settings, monkeypatch):
    settings.DEMO_DATA = True
    monkeypatch.setattr(DemoBuilder, "_finish", lambda self: 1 / 0)
    call_command("seed_demo", auto=True)
    assert not Usta.objects.exists()
    with pytest.raises(ZeroDivisionError):
        call_command("seed_demo")
