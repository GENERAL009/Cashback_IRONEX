from collections import Counter
from datetime import datetime, timedelta
from importlib import import_module

import pytest
from django.apps import apps
from django.db.models import F
from django.utils import timezone

from modules.core.models import Setting
from modules.crm.models import Usta
from modules.loyalty.models import Wallet
from modules.promo import rules
from modules.promo.models import Promocode, RouletteCampaign, RouletteSegment, SpinGrant, SpinResult
from modules.promo.services import active_campaign, grant_new_usta_spins, grant_spins
from modules.rewards.models import Gift, GiftClaim
from tests.conftest import Api

DAY = timedelta(days=1)


@pytest.fixture
def make_code(admin_api):
    def make(code="IRONEX50", type="coin", value=50_000, **fields):
        now = timezone.now()
        body = {
            "code": code,
            "type": type,
            "value": value,
            "valid_from": (now - timedelta(days=1)).isoformat(),
            "valid_to": (now + timedelta(days=30)).isoformat(),
            "max_total": 100,
        }
        return admin_api.post("/staff/promocodes", body | fields)

    return make


def redeem(api, code, **kwargs):
    return api.post("/usta/promocodes/redeem", {"code": code}, **kwargs)


def redeem_error(api, code):
    return api.error("post", "/usta/promocodes/redeem", {"code": code})


def test_coin_code(usta_api, make_code):
    make_code()
    result = redeem(usta_api, " ironex50 ", key="promo-kalit")
    assert result["coin_balance"] == 50_000
    assert redeem(usta_api, " ironex50 ", key="promo-kalit") == result
    assert redeem_error(usta_api, "IRONEX50") == "promo_limit_reached"
    assert redeem_error(usta_api, "YOQKOD99") == "promo_invalid"


def test_total_limit_and_dates(usta_api, make_usta, make_code, admin_api):
    code = make_code(max_total=1)
    redeem(Api(make_usta("Olim").user), "IRONEX50")
    assert redeem_error(usta_api, "IRONEX50") == "promo_limit_reached"
    path = f"/staff/promocodes/{code['id']}"
    assert admin_api.error("patch", path, {"value": 1}) == "promo_in_use"
    make_code("ESKIKOD1", valid_to=(timezone.now() - timedelta(hours=1)).isoformat())
    assert redeem_error(usta_api, "ESKIKOD1") == "promo_invalid"


def test_new_usta_code(usta, usta_api, make_code):
    make_code(audience="new")
    Usta.objects.filter(pk=usta.pk).update(created_at=timezone.now() - timedelta(days=31))
    assert redeem_error(usta_api, "IRONEX50") == "promo_new_only"


def test_guessing_is_limited(usta_api):
    for number in range(5):
        redeem_error(usta_api, f"TAXMIN{number}")
    redeem(usta_api, "TAXMIN99", status=429)


def test_old_rate_boost_code_does_not_work(usta_api, admin_api, make_code):
    """Zakaz foizini oshiruvchi kodlar bazada qolgan, lekin ishlamaydi va ro'yxatda yo'q."""
    make_code("BAHOR2027")
    Promocode.objects.update(type="rate_boost", is_active=False)
    assert redeem_error(usta_api, "BAHOR2027") == "promo_invalid"
    assert admin_api.get("/staff/promocodes")["count"] == 0


# --- Ruletka ------------------------------------------------------------------------------


def test_example_cost_from_docs():
    """docs 2.10 dagi g'ildirak: 14 800 / 0,92."""
    wheel = [
        ("coin", 5_000, 4500),
        ("coin", 10_000, 2800),
        ("coin", 25_000, 1500),
        ("spin", 1, 800),
        ("coin", 100_000, 300),
        ("gift", 300_000, 100),
    ]
    assert rules.expected_cost(wheel) == round(14_800 / 0.92)


def test_pick_follows_weights():
    counts = Counter(rules.pick([7000, 0, 3000]) for _ in range(20_000))
    assert counts[1] == 0
    assert 0.67 < counts[0] / 20_000 < 0.73


def test_spin_retry_returns_same_result(usta, usta_api):
    grant_spins(usta.pk, 2, SpinGrant.Reason.NEW_USTA)
    result = usta_api.post("/usta/roulette/spin", key="spin-kaliti")
    assert usta_api.post("/usta/roulette/spin", key="spin-kaliti") == result
    assert SpinResult.objects.count() == 1
    assert SpinGrant.objects.filter(used_at=None, reason="new_usta").count() == 1
    assert usta_api.get("/usta/roulette/history")["count"] == 1


def test_no_spins(usta, usta_api):
    assert usta_api.error("post", "/usta/roulette/spin") == "no_spins"
    grant_spins(usta.pk, 1, SpinGrant.Reason.PROMO, ttl_days=-1)
    assert usta_api.get("/usta/roulette")["spins_available"] == 0
    assert usta_api.error("post", "/usta/roulette/spin") == "no_spins"


def segment(prize_type, weight, value=0, **fields):
    return {"prize_type": prize_type, "weight": weight, "value": value} | fields


def new_wheel(admin_api, *segments):
    body = {"name": "Sinov", "segments": list(segments)}
    campaign = admin_api.post("/staff/roulette/campaigns", body)
    admin_api.post(f"/staff/roulette/campaigns/{campaign['id']}/activate")
    return campaign


def test_gift_prize_runs_out(usta, usta_api, admin_api):
    tool = Gift.objects.create(name="Asbob", stock=5)
    campaign = new_wheel(
        admin_api,
        segment("gift", 9999, 300_000, gift_id=str(tool.pk), remaining=1),
        segment("coin", 1, 10),
    )
    assert (campaign["version"], campaign["is_active"]) == (2, False)
    grant_spins(usta.pk, 2, SpinGrant.Reason.PROMO)
    # 10 000 dan 1 ehtimol bilan coin tushishi mumkin, shuning uchun coin sektorini vaqtincha
    # o'chirib turamiz
    RouletteSegment.objects.filter(prize_type="coin").update(weight=0)
    assert usta_api.post("/usta/roulette/spin")["segment"]["gift_name"] == "Asbob"
    RouletteSegment.objects.filter(prize_type="coin", campaign__version=2).update(weight=1)

    claim = GiftClaim.objects.get()
    tool.refresh_from_db()
    assert (claim.source, claim.status, claim.is_reserved, tool.reserved) == (
        "roulette",
        "unlocked",
        True,
        1,
    )
    wheel = usta_api.get("/usta/roulette")
    assert [s["probability_bps"] for s in wheel["segments"]] == [10_000]
    result = usta_api.post("/usta/roulette/spin")
    assert (result["segment"]["value"], result["coin_balance"]) == (10, 10)
    assert Wallet.objects.get(usta=usta).balance == 10


def test_wheel_validation(admin_api, operator_api):
    path = "/staff/roulette/campaigns"
    for segments, code in [
        ([segment("coin", 5000, 10), segment("coin", 4000, 10)], "invalid_weights"),
        (
            [segment("coin", 5000, 10, remaining=1), segment("spin", 5000, 1)],
            "no_unlimited_segment",
        ),
        ([segment("coin", 5000, 10), segment("gift", 5000, 10)], "invalid_segment"),
        ([segment("coin", 1000, 10), segment("spin", 9000, 1)], "too_many_spins"),
    ]:
        body = {"name": "Xato", "segments": segments}
        assert admin_api.error("post", path, body, status=422) == code
        operator_api.post(path, body, status=403)


# --- O'chirib yoqish ----------------------------------------------------------------------


def switch(admin_api, **settings):
    admin_api.patch("/staff/settings", settings)


def test_roulette_switch(usta, usta_api, admin_api, operator_api, make_code):
    make_code("OMADLI01", type="spin", value=1)
    grant_spins(usta.pk, 1, SpinGrant.Reason.PROMO)
    operator_api.patch("/staff/settings", {"roulette_enabled": False}, status=403)
    switch(admin_api, roulette_enabled=False)
    assert usta_api.get("/usta/me")["features"] == {"roulette": False, "promocodes": True}
    assert usta_api.get("/usta/roulette")["is_active"] is False
    assert usta_api.error("post", "/usta/roulette/spin") == "roulette_disabled"
    # Spin beradigan kod behuda sarflanmaydi, yangi ustaga ham ko'rinmaydigan spin berilmaydi
    assert redeem_error(usta_api, "OMADLI01") == "promo_invalid"
    grant_new_usta_spins(usta.pk)
    assert SpinGrant.objects.count() == 1

    switch(admin_api, roulette_enabled=True)
    assert usta_api.get("/usta/me")["features"]["roulette"] is True
    usta_api.post("/usta/roulette/spin")
    redeem(usta_api, "OMADLI01")


def test_spins_do_not_expire_while_roulette_is_off(usta, usta_api, admin_api):
    grant_spins(usta.pk, 1, SpinGrant.Reason.PROMO, ttl_days=3)
    grant_spins(usta.pk, 1, SpinGrant.Reason.PROMO, ttl_days=-20)
    switch(admin_api, roulette_enabled=False)
    # 10 kun o'chiq turdi
    Setting.objects.filter(key="roulette_enabled").update(updated_at=F("updated_at") - DAY * 10)
    SpinGrant.objects.update(expires_at=F("expires_at") - DAY * 10)
    assert usta_api.get("/usta/me")["spins_available"] == 0
    switch(admin_api, roulette_enabled=True)
    wheel = usta_api.get("/usta/roulette")
    assert wheel["spins_available"] == 1
    left = datetime.fromisoformat(wheel["spins_expire_at"]) - timezone.now()
    assert DAY * 2 < left <= DAY * 3
    switch(admin_api, roulette_enabled=True)  # qayta bosilsa, muddat yana uzaymaydi
    assert usta_api.get("/usta/roulette")["spins_expire_at"] == wheel["spins_expire_at"]


def test_promocodes_switch(usta_api, admin_api, make_code):
    make_code()
    switch(admin_api, promocodes_enabled=False)
    assert usta_api.get("/usta/me")["features"] == {"roulette": True, "promocodes": False}
    assert redeem_error(usta_api, "IRONEX50") == "promocodes_disabled"
    assert admin_api.get("/staff/promocodes")["items"][0]["used_count"] == 0
    switch(admin_api, promocodes_enabled=True)
    assert redeem(usta_api, "IRONEX50")["coin_balance"] == 50_000


def test_roulette_stopped_the_old_way_stays_off(seeded):
    """Yangilanishdan oldin o'chirib qo'yilgan ruletka o'z-o'zidan yoqilib qolmaydi."""
    migration = import_module("modules.promo.migrations.0004_roulette_switch")
    migration.keep_roulette_off(apps, None)
    assert active_campaign() is not None
    RouletteCampaign.objects.update(is_active=False)
    migration.keep_roulette_off(apps, None)
    assert active_campaign() is None
    Setting.objects.filter(key="roulette_enabled").update(value=True)
    assert active_campaign() is not None
