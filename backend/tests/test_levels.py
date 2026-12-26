"""Bosqich (rang) faqat ko'rinish: oxirgi davrda olingan coinga qaraydi (docs 2.2)."""

from datetime import timedelta

import pytest
from django.utils import timezone

from modules.core.services import update_settings
from modules.crm.models import Usta
from modules.loyalty.models import Level
from modules.loyalty.services import drop_levels, grant_coins, post_coins
from modules.notifications.models import OutboxEvent
from tests.conftest import Api, clock, run_together

NOW = timezone.localtime().replace(hour=12, minute=0, second=0, microsecond=0)


def after(days):
    """Bugundan shuncha kun keyin, tush payti."""
    return clock(NOW + timedelta(days=days))


@pytest.fixture
def give(usta, admin):
    def run(amount, day=0):
        with after(day):
            grant_coins(actor=admin, usta_id=usta.pk, amount=amount, reason="Savdo uchun")

    return run


@pytest.fixture
def me(usta):
    """Kabinet shuncha kundan keyin. Sessiya muddati aralashmasin, har safar yangidan kiradi."""

    def run(day=0):
        with after(day):
            return Api(usta.user).get("/usta/me")

    return run


def level(day=0):
    """Kechki vazifadan keyingi bosqich."""
    with after(day):
        drop_levels()
    return Usta.objects.get().level.name


def test_level_rises_by_coins(give, me):
    give(999_999)
    assert me()["level"]["name"] == "Bronza"
    give(1)
    assert me()["level"] == {"name": "Kumush", "color": "", "min_coins": 1_000_000}
    give(5_000_000)
    state = me()
    assert (state["level"]["name"], state["next_level"]) == ("Platina", None)
    assert (state["window_coins"], state["window_days"]) == (6_000_000, 90)


def test_only_company_coins_count(usta, me):
    for kind in ("promo", "roulette", "leaderboard"):
        post_coins(usta_id=usta.pk, amount=5_000_000, kind=kind, idempotency_key=kind)
    state = me()
    assert (state["level"]["name"], state["window_coins"]) == ("Bronza", 0)


def test_spending_does_not_lower_level(usta, give, me):
    give(3_000_000)
    post_coins(usta_id=usta.pk, amount=-3_000_000, kind="gift_purchase", idempotency_key="buy")
    assert level() == "Oltin"
    assert (me()["coin_balance"], me()["window_coins"]) == (0, 3_000_000)


def test_level_goes_down_step_by_step(give, me):
    """90 kun coin olmasa bittaga tushadi, keyin har 30 kunda yana bittaga."""
    give(6_000_000)
    today = timezone.localdate(NOW)
    assert me(10)["level_drop"] == {
        "date": str(today + timedelta(days=90)),
        "level_name": "Oltin",
        "coins_needed": 6_000_000,
    }
    assert level(89) == "Platina"
    assert level(90) == "Oltin"
    assert level(90) == "Oltin"  # vazifa bir kunda ko'p marta ishlaydi
    assert me(91)["level_drop"] == {
        "date": str(today + timedelta(days=120)),
        "level_name": "Kumush",
        "coins_needed": 3_000_000,
    }
    assert level(119) == "Oltin"
    assert level(120) == "Kumush"
    assert level(150) == "Bronza"
    assert me(151)["level_drop"] is None
    assert level(400) == "Bronza"
    assert OutboxEvent.objects.filter(type="level.lost").count() == 3


def test_regular_coins_keep_level(give, me):
    for day in range(0, 300, 30):
        give(1_000_000, day)
        level(day)
    assert level(270) == "Oltin"
    # 180-kundagi coin 270-kuni davrdan chiqdi. Yana 1 000 000 olsa, bosqich saqlanadi
    drop = me(270)["level_drop"]
    assert (drop["level_name"], drop["coins_needed"]) == ("Kumush", 1_000_000)
    give(1_000_000, 299)
    assert level(300) == "Oltin"


def test_coins_during_decline(give, me):
    give(6_000_000)
    assert level(90) == "Oltin"
    give(1_000_000, 100)  # Kumushga yetadi: Oltindan pastga tashlamaydi
    assert me(100)["level"]["name"] == "Oltin"
    give(5_000_000, 110)
    assert me(110)["level"]["name"] == "Platina"
    # Tushish hisobi yangidan boshlanadi: 100-kundagi coin 190-kuni davrdan chiqadi
    assert level(189) == "Platina"
    assert level(190) == "Oltin"


def test_small_correction_during_decline(give):
    """Ozgina tuzatish sekin tushayotgan ustani birdan eng pastga tashlamaydi."""
    give(6_000_000)
    assert level(90) == "Oltin"
    give(-100, 95)
    assert Usta.objects.get().level.name == "Oltin"


def test_new_rules_apply_at_once(usta, give, admin_api, operator_api):
    give(2_000_000)
    rows = [
        {"id": row["id"], "min_coins": row["min_coins"] // 2}
        for row in operator_api.get("/staff/levels")
    ]
    operator_api.put("/staff/levels", {"levels": rows}, status=403)
    saved = admin_api.put("/staff/levels", {"levels": rows})
    assert [row["min_coins"] for row in saved] == [0, 500_000, 1_500_000, 3_000_000]
    assert [row["usta_count"] for row in saved] == [0, 0, 1, 0]
    path = f"/staff/levels/{rows[2]['id']}"
    admin_api.patch(path, {"min_coins": 2_500_000})
    card = admin_api.get(f"/staff/ustas/{usta.pk}")
    assert (card["level_name"], card["level_drop"]["level_name"]) == ("Kumush", "Bronza")
    assert OutboxEvent.objects.filter(type__startswith="level.").count() == 1  # ommaviy xabar yo'q


def test_new_name_does_not_interrupt_decline(give, admin_api):
    give(6_000_000)
    assert level(90) == "Oltin"  # coini yo'q, lekin bittalab tushadi
    rows = admin_api.get("/staff/levels")
    admin_api.patch(f"/staff/levels/{rows[2]['id']}", {"name": "Tilla", "color": "#ffcc00"})
    same = [{"id": row["id"], "min_coins": row["min_coins"]} for row in rows]
    admin_api.put("/staff/levels", {"levels": same})
    assert Usta.objects.get().level.name == "Tilla"


def test_window_is_changed_by_admin(usta, admin, give, admin_api):
    give(3_000_000, day=-20)
    assert Usta.objects.get().level.name == "Oltin"
    admin_api.patch("/staff/settings", {"level_window_days": 10})
    assert Usta.objects.get().level.name == "Bronza"
    admin_api.patch("/staff/settings", {"level_window_days": 90, "level_drop_days": 5})
    assert Usta.objects.get().level.name == "Oltin"
    admin_api.patch("/staff/settings", {"level_window_days": 0}, status=422)


def test_level_admin(usta, give, admin_api, usta_api):
    body = {"name": "Olmos", "min_coins": 5_000_000, "color": "#aabbcc"}
    assert admin_api.error("post", "/staff/levels", body, status=422) == "invalid_levels"
    created = admin_api.post("/staff/levels", body | {"min_coins": 9_000_000})
    assert (created["position"], created["usta_count"]) == (5, 0)
    give(9_000_000)
    assert usta_api.get("/usta/me")["level"]["color"] == "#aabbcc"
    admin_api.patch(f"/staff/levels/{created['id']}", {"is_active": False})
    assert usta_api.get("/usta/me")["level"]["name"] == "Platina"
    assert len(usta_api.get("/usta/levels")) == 4
    first = Level.objects.get(position=1)
    for change in ({"is_active": False}, {"min_coins": 5}):
        path = f"/staff/levels/{first.pk}"
        assert admin_api.error("patch", path, change, status=422) == "invalid_levels"
    assert Api().get("/public/levels")[1] == {
        "name": "Kumush",
        "min_coins": 1_000_000,
        "position": 2,
        "color": "",
    }


@pytest.mark.django_db(transaction=True)
def test_grants_and_new_rules_in_parallel(make_usta, admin):
    """Qulflar bir-birini kutib qolmaydi va oxirida hammaning bosqichi to'g'ri."""
    ustas = [make_usta() for _ in range(4)]

    def give(usta):
        return lambda: (
            grant_coins(actor=admin, usta_id=usta.pk, amount=1_000_000, reason="Savdo uchun").amount
        )

    rows = [
        {"id": str(row.pk), "min_coins": row.min_coins * 2}
        for row in Level.objects.order_by("position")
    ]

    def change():
        body = {"levels": rows}
        path = "/api/v1/staff/levels"
        return Api(admin).client.put(path, body, content_type="application/json")

    results = run_together([*[give(usta) for usta in ustas], change, change])
    assert sorted(results) == [200, 200, *[1_000_000] * 4]
    update_settings({"level_drop_days": 1})
    drop_levels()
    assert set(Usta.objects.values_list("level__name", flat=True)) == {"Bronza"}
