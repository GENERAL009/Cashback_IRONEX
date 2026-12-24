"""Zakazdan hamyongacha: docs/02-biznes-qoidalar.md va docs/08-mvp-reja.md, 8.1."""

from datetime import timedelta

import pytest
from django.utils import timezone

from modules.catalog.models import ProductCategory
from modules.crm.models import ClientAttribution
from modules.loyalty.models import BallEntry, CashbackAccrual, CoinEntry, Level, Wallet
from modules.loyalty.services import find_wallet_mismatches
from modules.loyalty.tasks import release_due_cashbacks
from modules.notifications.models import OutboxEvent
from modules.notifications.services import dispatch_next
from modules.rewards.models import Gift, GiftClaim, LevelGift
from tests.conftest import Api, finish, pay

LEAD = {"client_name": "Mijoz", "client_phone": "+998971112233", "client_consent": True}


@pytest.fixture
def level_gifts(seeded):
    """Har bosqichga bittadan sovg'a: {"Kumush": Gift, ...}"""
    gifts = {}
    for level in Level.objects.exclude(position=1):
        gifts[level.name] = Gift.objects.create(name=f"{level.name} sovg'asi", stock=5)
        LevelGift.objects.create(level=level, gift=gifts[level.name])
    return gifts


def set_ball(usta, order, amount):
    """Boshlang'ich ball: mavjud cashbackka bog'langan yozuv bilan."""
    accrual = CashbackAccrual.objects.get(order_id=order["id"])
    BallEntry.objects.create(
        usta=usta,
        amount=amount,
        accrual=accrual,
        idempotency_key="boshlangich",
        effective_at=timezone.now(),
    )


def test_example_from_docs(usta, usta_api, make_order, release, level_gifts):
    """2.4 dagi misol: Kumush, 17 600 ball, 24 mln so'mlik zakaz."""
    first = make_order(usta, amount=1_000_000)
    set_ball(usta, first, 17_500)
    release(first)  # +100 ball: jami 17 600, Kumush
    assert usta_api.get("/usta/me")["level"]["name"] == "Kumush"
    before = usta_api.get("/usta/me")["coin_balance"]

    order = make_order(usta, amount=24_000_000)
    assert order["cashback_amount"] == 600_000
    release(order)
    me = usta_api.get("/usta/me")
    assert me["coin_balance"] - before == 600_000
    assert (me["ball"], me["level"]["name"], me["level"]["rate_bps"]) == (20_000, "Oltin", 300)
    names = {claim["gift_name"] for claim in usta_api.get("/usta/gift-claims")["items"]}
    assert names == {"Kumush sovg'asi", "Oltin sovg'asi"}
    assert make_order(usta, amount=1_000_000)["cashback_amount"] == 30_000


def test_pending_coins_are_visible_but_not_spendable(usta, usta_api, make_order):
    make_order(usta, amount=10_000_000)
    me = usta_api.get("/usta/me")
    assert (me["coin_balance"], me["coin_pending"], me["ball"]) == (0, 200_000, 0)
    release_due_cashbacks()  # 7 kun o'tmagan
    assert usta_api.get("/usta/me")["coin_balance"] == 0


def test_release_task_twice_posts_once(usta, make_order):
    make_order(usta)
    CashbackAccrual.objects.update(release_at=timezone.now())
    release_due_cashbacks()
    release_due_cashbacks()
    assert Wallet.objects.get(usta=usta).balance == 200_000
    assert CoinEntry.objects.count() == BallEntry.objects.count() == 1
    assert find_wallet_mismatches() == []


def test_paid_first_or_completed_first_gives_one_cashback(usta, make_order, operator_api):
    paid_first = make_order(usta, done=False)
    pay(operator_api, paid_first, 10_000_000)
    assert not CashbackAccrual.objects.exists()
    for status in ("confirmed", "in_production", "completed"):
        path = f"/staff/orders/{paid_first['id']}/transition"
        operator_api.post(path, {"status": status})
    assert CashbackAccrual.objects.count() == 1

    completed_first = make_order(usta, done=False)
    for status in ("confirmed", "in_production", "completed"):
        path = f"/staff/orders/{completed_first['id']}/transition"
        operator_api.post(path, {"status": status})
    pay(operator_api, completed_first, 4_000_000)
    assert CashbackAccrual.objects.count() == 1
    order = pay(operator_api, completed_first, 6_000_000)
    assert (order["payment_status"], order["cashback_amount"]) == ("paid", 200_000)


def test_two_levels_at_once(usta, usta_api, make_order, release, level_gifts):
    release(make_order(usta, amount=250_000_000))
    claims = usta_api.get("/usta/gift-claims?status=unlocked")["items"]
    assert len(claims) == 2
    assert usta_api.get("/usta/me")["level"]["name"] == "Oltin"


def test_rate_change_keeps_old_cashbacks(usta, admin_api, make_order):
    order = make_order(usta)
    bronza = Level.objects.get(position=1)
    profnastil = ProductCategory.objects.get(code="profnastil")
    rates = [
        {"level_id": str(bronza.pk), "rate_bps": 300},
        {"level_id": str(bronza.pk), "category_id": str(profnastil.pk), "rate_bps": 500},
    ]
    preview = admin_api.post("/staff/cashback-rates/preview", {"rates": rates})
    assert preview[1]["old_rate_bps"] == 200
    assert preview[1]["coin_difference_30_days"] == 300_000
    assert preview[0]["coin_difference_30_days"] == 0  # profnastilning endi o'z foizi bor
    assert len(admin_api.put("/staff/cashback-rates", {"rates": rates})) == 5

    assert CashbackAccrual.objects.get(order_id=order["id"]).coin_amount == 200_000
    assert make_order(usta)["cashback_amount"] == 500_000
    assert make_order(usta, category="gibka")["cashback_amount"] == 300_000
    admin_api.patch(f"/staff/ustas/{usta.pk}", {"personal_rate_bps": 100})
    assert make_order(usta)["cashback_amount"] == 100_000
    # Alohida foizni olib tashlash
    admin_api.patch(f"/staff/ustas/{usta.pk}", {"personal_rate_bps": None})
    admin_api.put("/staff/cashback-rates", {"rates": [rates[1] | {"rate_bps": None}]})
    assert make_order(usta)["cashback_amount"] == 300_000


def test_rates_are_validated(admin_api, operator_api):
    level = Level.objects.get(position=1)
    body = {"rates": [{"level_id": str(level.pk), "rate_bps": 3000}]}
    code = admin_api.error("put", "/staff/cashback-rates", body, status=422)
    assert code == "rate_out_of_range"
    operator_api.put("/staff/cashback-rates", body, status=403)


def test_service_amount_gives_no_cashback(usta, make_order):
    order = make_order(usta, amount=10_000_000, service_amount=2_000_000)
    assert (order["total_amount"], order["eligible_amount"]) == (12_000_000, 10_000_000)
    assert order["cashback_amount"] == 200_000


def test_big_cashback_waits_for_admin(usta, usta_api, operator_api, admin_api, make_order):
    order = make_order(usta, amount=60_000_000)  # 1 200 000 coin
    assert order["cashback_status"] == "needs_approval"
    path = f"/staff/cashbacks/{order['cashback_id']}"
    operator_api.post(f"{path}/approve", status=403)
    CashbackAccrual.objects.update(release_at=timezone.now())
    release_due_cashbacks()
    assert usta_api.get("/usta/me")["coin_balance"] == 0
    admin_api.post(f"{path}/approve")
    release_due_cashbacks()
    assert usta_api.get("/usta/me")["coin_balance"] == 1_200_000


def test_splitting_order_hits_daily_limit(usta, make_order):
    assert make_order(usta, amount=30_000_000)["cashback_status"] == "pending"
    order = make_order(usta, amount=30_000_000)
    assert order["cashback_status"] == "needs_approval"
    assert CashbackAccrual.objects.get(order_id=order["id"]).approval_reasons == ["daily_limit"]


def test_own_phone_needs_approval(usta, make_order, admin_api, usta_api):
    order = make_order(usta, client_phone=usta.user.phone)
    assert order["cashback_status"] == "needs_approval"
    path = f"/staff/cashbacks/{order['cashback_id']}/reject"
    assert admin_api.post(path, {"reason": "O'ziga zakaz"})["approval_reasons"] == ["same_phone"]
    assert usta_api.get("/usta/cashbacks")["items"][0]["status"] == "cancelled"


# --- Mijoz biriktirish --------------------------------------------------------------------


def test_client_belongs_to_first_usta(usta, usta_api, make_usta, operator_api, make_order):
    usta_api.post("/usta/leads", LEAD)
    assert usta_api.error("post", "/usta/leads", LEAD) == "lead_exists"
    second = make_usta("Olim")
    error = Api(second.user).post("/usta/leads", LEAD, status=409)["error"]
    assert error["code"] == "client_taken"
    assert "Jasur" not in error["message"]

    # Operator ustani tanlamasa ham zakaz biriktirilgan ustaga yoziladi
    order = make_order(client_phone=LEAD["client_phone"], done=False)
    assert order["usta_id"] == str(usta.pk)
    assert usta_api.get("/usta/leads")["items"][0]["status"] == "ordered"
    with pytest.raises(AssertionError, match="client_taken"):
        make_order(second, client_phone=LEAD["client_phone"])


def test_attribution_expires(usta, usta_api, make_usta, make_order):
    usta_api.post("/usta/leads", LEAD)
    ClientAttribution.objects.update(
        starts_at=timezone.now() - timedelta(days=181), ends_at=timezone.now() - timedelta(days=1)
    )
    assert make_order(client_phone=LEAD["client_phone"], done=False)["usta_id"] is None


def test_direct_client_is_not_attributed(usta_api, make_order):
    make_order(client_phone=LEAD["client_phone"], done=False)
    assert usta_api.error("post", "/usta/leads", LEAD) == "client_taken"


def test_referral_code(usta, make_order):
    order = make_order(referral_code=usta.referral_code.lower(), done=False)
    assert order["usta_name"] == "Jasur Karimov"
    assert ClientAttribution.objects.get().usta == usta


def test_admin_reassigns_client(usta_api, make_usta, admin_api, operator_api, make_order):
    usta_api.post("/usta/leads", LEAD)
    second = make_usta("Olim")
    client = operator_api.get("/staff/clients")["items"][0]
    path = f"/staff/clients/{client['id']}/reassign"
    body = {"usta_id": str(second.pk), "reason": "Mijoz tasdiqladi"}
    operator_api.post(path, body, status=403)
    assert admin_api.post(path, body)["usta_name"] == "Olim Karimov"
    assert make_order(client_phone=LEAD["client_phone"], done=False)["usta_id"] == str(second.pk)


# --- Zakaz qoidalari ----------------------------------------------------------------------


def test_order_rules(usta, make_order, operator_api):
    order = make_order(usta, done=False)
    path = f"/staff/orders/{order['id']}"
    skip = {"status": "completed"}
    assert operator_api.error("post", f"{path}/transition", skip) == "invalid_transition"
    too_much = {"amount": 10_000_001, "method": "cash"}
    assert operator_api.error("post", f"{path}/payments", too_much) == "overpayment"
    pay(operator_api, order, 9_000_000)
    item = {k: order["items"][0][k] for k in ("category_id", "title", "quantity", "unit")}
    cheaper = {"items": [item | {"amount": 8_000_000}]}
    assert operator_api.error("patch", path, cheaper) == "total_below_paid"
    bigger = operator_api.patch(path, {"items": [item | {"amount": 12_000_000}]})
    assert (bigger["total_amount"], bigger["payment_status"]) == (12_000_000, "partial")
    finish_rest = {"amount": 3_000_000, "method": "card"}
    operator_api.post(f"{path}/payments", finish_rest)
    for status in ("confirmed", "in_production", "completed"):
        operator_api.post(f"{path}/transition", {"status": status})
    assert operator_api.error("patch", path, {"note": "x"}) == "order_closed"


def test_payment_retry_is_not_doubled(usta, make_order, operator_api):
    order = make_order(usta, done=False)
    for _ in range(2):
        result = pay(operator_api, order, 1_000_000, key="tolov-kaliti-1")
    assert (result["paid_amount"], len(result["payments"])) == (1_000_000, 1)
    body = {"amount": 2_000_000, "method": "cash"}
    path = f"/staff/orders/{order['id']}/payments"
    assert operator_api.error("post", path, body, key="tolov-kaliti-1") == "idempotency_conflict"


def test_order_and_payment_without_key(usta, make_order, operator_api):
    """Kalit bu yerda ixtiyoriy, javob baribir bir xil ko'rinishda."""
    order = make_order(usta, done=False)
    body = {"amount": 1_000_000, "method": "cash"}
    path = f"/api/v1/staff/orders/{order['id']}/payments"
    response = operator_api.client.post(path, body, content_type="application/json")
    assert response.status_code == 200
    assert response.json().keys() == order.keys()
    assert response.json()["client_name"] == "Mijoz"


def test_order_filters(usta, make_order, operator_api):
    make_order(usta)
    make_order(done=False, category="stellaj", client_name="Anvar")
    for query, count in {
        "status=completed": 1,
        "payment_status=paid": 1,
        "payment_status=unpaid": 1,
        "payment_status=partial": 0,
        "search=anvar": 1,
        f"usta_id={usta.pk}": 1,
        "limit=1": 2,
    }.items():
        assert operator_api.get(f"/staff/orders?{query}")["count"] == count, query


# --- Qaytarish ----------------------------------------------------------------------------


def return_goods(order, amount, operator_api, admin_api):
    item = operator_api.get(f"/staff/orders/{order['id']}")["items"][0]
    body = {"items": [{"order_item_id": item["id"], "amount": amount}], "reason": "Yaroqsiz"}
    request = operator_api.post(f"/staff/orders/{order['id']}/returns", body)
    operator_api.post(f"/staff/returns/{request['id']}/approve", status=403)
    admin_api.post(f"/staff/returns/{request['id']}/approve")
    return request


def test_return_while_pending(usta, make_order, operator_api, admin_api):
    order = make_order(usta)
    return_goods(order, 4_000_000, operator_api, admin_api)
    accrual = CashbackAccrual.objects.get()
    assert (accrual.coin_amount, accrual.ball_amount, accrual.status) == (120_000, 600, "pending")
    return_goods(order, 6_000_000, operator_api, admin_api)
    accrual.refresh_from_db()
    assert accrual.status == "cancelled"
    assert operator_api.get(f"/staff/orders/{order['id']}")["status"] == "returned"
    assert not CoinEntry.objects.exists()


def test_return_after_spending_goes_negative(
    usta, usta_api, make_order, operator_api, admin_api, release, level_gifts
):
    order = make_order(usta, amount=50_000_000)
    release(order)  # 1 000 000 coin, 5 000 ball: Kumush
    tool = Gift.objects.create(name="Pech", coin_price=900_000, stock=2)
    usta_api.post(f"/usta/gifts/{tool.pk}/buy")
    claim = usta_api.get("/usta/gift-claims?status=unlocked")["items"][0]

    return_goods(order, 50_000_000, operator_api, admin_api)
    me = usta_api.get("/usta/me")
    assert (me["coin_balance"], me["ball"], me["level"]["name"]) == (-900_000, 0, "Bronza")
    assert usta_api.error("post", f"/usta/gifts/{tool.pk}/buy") == "insufficient_coins"
    path = f"/usta/gift-claims/{claim['id']}"
    assert usta_api.error("post", f"{path}/request") == "negative_balance"
    # Topshirilmagan bosqich sovg'asi bekor bo'ldi, bosqichga qayta yetganda yana ochiladi
    assert usta_api.get(path)["status"] == "cancelled"
    release(make_order(usta, amount=50_000_000))
    assert usta_api.get(path)["status"] == "unlocked"
    assert GiftClaim.objects.filter(source="level").count() == 1
    assert find_wallet_mismatches() == []


def test_delivered_level_gift_is_not_given_twice(
    usta, make_order, operator_api, admin_api, release, level_gifts
):
    order = make_order(usta, amount=50_000_000)
    release(order)
    GiftClaim.objects.update(status="delivered")
    return_goods(order, 50_000_000, operator_api, admin_api)
    release(make_order(usta, amount=50_000_000))
    assert [c.status for c in GiftClaim.objects.all()] == ["delivered"]


def test_return_before_full_payment(usta, make_order, operator_api, admin_api):
    order = make_order(usta, done=False)
    for status in ("confirmed", "in_production", "completed"):
        operator_api.post(f"/staff/orders/{order['id']}/transition", {"status": status})
    pay(operator_api, order, 7_000_000)
    return_goods(order, 3_000_000, operator_api, admin_api)
    assert CashbackAccrual.objects.get().coin_amount == 140_000


def test_cannot_return_more_than_bought(usta, make_order, operator_api, admin_api):
    order = make_order(usta)
    return_goods(order, 9_000_000, operator_api, admin_api)
    item = order["items"][0]["id"]
    body = {"items": [{"order_item_id": item, "amount": 1_000_001}], "reason": "Yaroqsiz"}
    path = f"/staff/orders/{order['id']}/returns"
    assert operator_api.error("post", path, body) == "return_too_large"


def test_raised_threshold_keeps_level(usta, usta_api, make_order, admin_api, operator_api, release):
    order = make_order(usta, amount=50_000_000)
    release(order)
    kumush = Level.objects.get(name="Kumush")
    admin_api.patch(f"/staff/levels/{kumush.pk}", {"min_ball": 8_000})
    release(make_order(usta, amount=1_000_000))
    assert usta_api.get("/usta/me")["level"]["name"] == "Kumush"


# --- Himoya va xabarlar -------------------------------------------------------------------


def test_usta_sees_only_own_data(usta_api, make_usta, make_order):
    other = make_usta("Olim")
    order = make_order(other)
    usta_api.get(f"/usta/cashbacks/{order['cashback_id']}", status=404)
    assert usta_api.get("/usta/cashbacks")["count"] == 0
    for path in ("/staff/orders", "/staff/dashboard", "/staff/settings", "/staff/audit-log"):
        usta_api.get(path, status=403)
        Api().get(path, status=401)


def test_manual_adjustment(usta, admin_api, operator_api):
    path = f"/staff/ustas/{usta.pk}/coin-adjustments"
    body = {"amount": 5_000, "reason": "Xatoni tuzatish"}
    operator_api.post(path, body, status=403)
    for _ in range(2):
        assert admin_api.post(path, body, key="tuzatish-1")["balance_after"] == 5_000
    minus = {"amount": -6_000, "reason": "Xatoni tuzatish"}
    assert admin_api.error("post", path, minus) == "insufficient_coins"
    admin_api.post(path, {"amount": 1, "reason": ""}, status=422)


def test_every_published_event_has_handler(
    usta, usta_api, make_order, release, operator_api, admin_api, level_gifts
):
    usta_api.post("/usta/leads", LEAD)
    order = make_order(usta, amount=50_000_000)
    release(order)
    return_goods(order, 50_000_000, operator_api, admin_api)
    from modules.notifications.models import OutboxEvent

    while dispatch_next():
        pass
    assert set(OutboxEvent.objects.values_list("status", flat=True)) == {"sent"}


# --- Mijoz yozuvi: ekranlar uchun ---------------------------------------------------------


def test_lead_shows_category_and_order(usta, usta_api, operator_api, make_order):
    categories = {row["code"]: row["id"] for row in usta_api.get("/usta/categories")}
    lead = usta_api.post("/usta/leads", LEAD | {"category_id": categories["stellaj"]})
    assert (lead["category_name"], lead["order"]) == ("Stellaj", None)
    order = make_order(client_phone=LEAD["client_phone"], done=False)
    shown = usta_api.get("/usta/leads?status=ordered")["items"][0]["order"]
    assert (shown["number"], shown["payment_status"], shown["cashback_amount"]) == (
        order["number"],
        "unpaid",
        None,
    )
    finish(operator_api, order)
    shown = usta_api.get("/usta/leads?status=completed")["items"][0]
    assert shown["order"]["cashback_status"] == "pending"
    assert shown["order"]["cashback_amount"] == 200_000
    assert operator_api.get("/staff/statistics")["leads"]["ordered"] == 1

    assert usta_api.get(f"/usta/leads?category_id={categories['stellaj']}")["count"] == 1
    assert usta_api.get(f"/usta/leads?category_id={categories['rezka']}")["count"] == 0
    assert usta_api.get("/usta/leads?search=yoq")["count"] == 0
    missing = LEAD | {"client_phone": "+998935550000", "category_id": lead["id"]}
    assert usta_api.error("post", "/usta/leads", missing, status=404) == "category_not_found"


PUBLIC_LEAD = {
    "client_name": "Zilola",
    "client_phone": "+998935551122",
    "consent": True,
    "context": {"profile": "C21", "ral": "8017", "area": 180},
}


def test_lead_from_configurator(usta, usta_api, operator_api, make_order):
    assert Api().post("/public/leads", PUBLIC_LEAD) == {"status": "new"}
    Api().post("/public/leads", PUBLIC_LEAD | {"website": "spam"})
    leads = operator_api.get("/staff/leads?source=configurator_3d")
    lead = leads["items"][0]
    assert (leads["count"], lead["usta_id"], lead["usta_name"]) == (1, None, None)
    assert lead["context"]["ral"] == "8017"
    while dispatch_next():
        pass
    assert not OutboxEvent.objects.exclude(status="sent").exists()

    # Ustasiz mijozni keyin usta ham yozdira oladi, saytdan kelgan zakaz esa so'rovga ulanadi
    order = make_order(client_phone=PUBLIC_LEAD["client_phone"], done=False)
    assert order["usta_id"] is None
    assert operator_api.get(f"/staff/leads/{lead['id']}")["order"]["id"] == order["id"]


def test_public_lead_limits(seeded):
    error = Api().error
    assert error("post", "/public/leads", PUBLIC_LEAD | {"consent": False}, status=422)
    big = PUBLIC_LEAD | {"context": {"note": "a" * 5000}}
    assert error("post", "/public/leads", big, status=422) == "validation_error"
    nul = PUBLIC_LEAD | {"context": {"note": "a\x00"}}
    assert error("post", "/public/leads", nul, status=422) == "validation_error"
    for _ in range(5):
        Api().post("/public/leads", PUBLIC_LEAD)
    assert error("post", "/public/leads", PUBLIC_LEAD, status=429) == "too_many_requests"


def test_staff_lists_ordering(usta, make_usta, usta_api, operator_api, make_order):
    make_usta("Anvar")
    usta_api.post("/usta/leads", LEAD | {"client_name": "Botir"})
    usta_api.post("/usta/leads", LEAD | {"client_name": "Aziz", "client_phone": "+998935550001"})
    make_order(usta, amount=5_000_000, client_name="Yusuf")
    make_order(amount=9_000_000, client_name="Akmal", done=False)

    def values(path, field):
        return [row[field] for row in operator_api.get(path)["items"]]

    assert values("/staff/leads?ordering=client_name", "client_name") == ["Aziz", "Botir"]
    assert values("/staff/orders?ordering=-total_amount", "client_name") == ["Akmal", "Yusuf"]
    assert values("/staff/orders?ordering=client_name", "client_name") == ["Akmal", "Yusuf"]
    assert values("/staff/orders?ordering=number", "client_name") == ["Yusuf", "Akmal"]
    assert values("/staff/ustas?ordering=first_name", "first_name") == ["Anvar", "Jasur"]
    for ordering in ("level", "-level", "ball", "-ball", "coin_balance", "-sales_amount"):
        assert len(values(f"/staff/ustas?ordering={ordering}", "id")) == 2


def test_wallet_shows_order(usta, usta_api, admin_api, make_order, release):
    order = make_order(usta, client_name="Kamola")
    release(order)
    item = order["items"][0]
    body = {"items": [{"order_item_id": item["id"], "amount": 5_000_000}], "reason": "Ortiqcha"}
    request = admin_api.post(f"/staff/orders/{order['id']}/returns", body)
    admin_api.post(f"/staff/returns/{request['id']}/approve")
    adjustment = {"amount": 5, "reason": "Tuzatish"}
    created = admin_api.post(f"/staff/ustas/{usta.pk}/coin-adjustments", adjustment)
    assert created["order_number"] is None

    rows = usta_api.get("/usta/wallet/entries")["items"]
    assert [(row["kind"], row["order_number"], row["client_name"]) for row in rows] == [
        ("adjustment", None, None),
        ("cashback_reversal", order["number"], "Kamola"),
        ("cashback", order["number"], "Kamola"),
    ]
    assert usta_api.get("/usta/wallet/entries?direction=in")["count"] == 2
    out = usta_api.get("/usta/wallet/entries?direction=out")["items"]
    assert [row["amount"] for row in out] == [-100_000]
