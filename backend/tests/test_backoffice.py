from datetime import datetime
from uuid import uuid4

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


def test_dashboard(usta, make_order, operator_api, grant):
    make_order(amount=65_000_000)
    grant(usta, 300_000)
    grant(usta, -50_000)
    data = operator_api.get("/staff/dashboard")
    assert (data["month"]["sales_amount"], data["month"]["coins_given"]) == (65_000_000, 250_000)
    assert data["totals"]["coin_balance"] == 250_000
    assert len(data["coins_by_month"]) == 12
    month = f"{timezone.localdate():%Y-%m}"
    assert data["coins_by_month"][-1] == {"month": month, "coins": 250_000}
    assert data["coins_by_month"][0]["coins"] == 0
    top = data["top_ustas"][0]
    assert (top["name"], top["coins"]) == ("Jasur Karimov", 250_000)


def test_statistics(usta, make_order, operator_api, grant):
    make_order()
    make_order(category="stellaj", amount=1_000_000)
    grant(usta, 200_000)
    grant(usta, 50_000)
    data = operator_api.get("/staff/statistics")
    assert data["sales"] == {"amount": 11_000_000, "orders": 2, "average_order": 5_500_000}
    assert [row["name"] for row in data["sales_by_category"]] == ["Profnastil", "Stellaj"]
    assert data["sales_by_day"][0]["orders"] == 2
    assert data["coins"] == {"grant": 250_000}
    assert data["coin_grants"] == {"count": 2, "ustas": 1, "coins": 250_000}
    operator_api.get("/staff/statistics?date_from=2027-02-01&date_to=2027-01-01", status=422)


def test_usta_list(usta, make_usta, operator_api, grant):
    make_usta("Olim", "Aliyev", region="Samarqand")
    grant(usta, 100)

    def names(query):
        return [row["first_name"] for row in operator_api.get(f"/staff/ustas?{query}")["items"]]

    for ordering in ("-coins_granted", "-window_coins", "-coin_balance", "first_name"):
        assert names(f"ordering={ordering}") == ["Jasur", "Olim"], ordering
    assert names("search=olim aliyev") == names("region=Samarqand") == ["Olim"]
    detail = operator_api.get(f"/staff/ustas/{usta.pk}")
    assert (detail["window_coins"], detail["next_level"]["remaining"]) == (100, 999_900)


def test_settings(admin_api, operator_api):
    body = {"new_usta_days": 10, "level_drop_days": 15}
    operator_api.patch("/staff/settings", body, status=403)
    assert admin_api.patch("/staff/settings", body)["new_usta_days"] == 10
    assert get_setting("level_drop_days") == 15
    admin_api.patch("/staff/settings", {"level_drop_days": 0}, status=422)
    log = admin_api.get("/staff/audit-log?action=setting.")["items"]
    assert {"new_usta_days": 30} in [row["before"] for row in log]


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


def test_category_names_and_rates(admin_api, operator_api):
    before = admin_api.get("/staff/categories")
    assert {c["cashback_bps"] for c in before} == {0}
    rows = [{k: c[k] for k in ("id", "name", "cashback_bps")} for c in before]
    rows[0] |= {"name": "Profnastil HC", "cashback_bps": 250}

    operator_api.error("put", "/staff/categories", {"categories": rows}, status=403)
    saved = admin_api.put("/staff/categories", {"categories": rows})
    assert saved == operator_api.get("/staff/categories")
    assert (saved[0]["name"], saved[0]["cashback_bps"]) == ("Profnastil HC", 250)
    assert saved[1:] == before[1:]

    # Jurnalga faqat o'zgargan qator yoziladi
    log = admin_api.get("/staff/audit-log?action=category.")
    assert log["count"] == 1
    assert log["items"][0]["before"]["cashback_bps"] == 0
    assert log["items"][0]["after"]["cashback_bps"] == 250

    # Bitta qator xato bo'lsa, boshqalari ham saqlanmaydi
    unknown = {"id": str(uuid4()), "name": "Yo'q", "cashback_bps": 0}
    changed = rows[0] | {"cashback_bps": 900}
    body = {"categories": [changed, unknown]}
    assert admin_api.error("put", "/staff/categories", body, status=404) == "not_found"
    for wrong in ({"cashback_bps": 10_001}, {"cashback_bps": -1}, {"name": " "}):
        admin_api.put("/staff/categories", {"categories": [rows[0] | wrong]}, status=422)
    assert admin_api.get("/staff/categories") == saved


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
    order = make_order()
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
            opening = usta.coins_granted - row.coins  # eski daftardan o'tgan mayda qoldiq
            assert usta.coin_balance == row.balance and 0 <= opening < 250_000, row.name
            if usta.user.is_active:
                assert ranks[row.name]["coins"] == row.month_coins, row.name
        jasur = ustas["Jasur Karimov"]
        assert (jasur.coins_granted, jasur.level.name) == (3_990_000, "Kumush")
        assert ranks["Jasur Karimov"]["rank"] == 4
        pending = dashboard()["pending"]
    assert (pending["applications"], pending["leads"], pending["gift_claims"]) == (12, 4, 5)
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
    assert jasur.get("/usta/wallet/entries")["items"][0]["amount"] == 475_000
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
