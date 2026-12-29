"""Saytdan kelgan so'rovlar va zakazlar."""

import pytest

from modules.catalog.models import ProductCategory
from modules.loyalty.models import CoinEntry, Wallet
from tests.conftest import Api, finish, pay

LEAD = {
    "client_name": "Zilola",
    "client_phone": "+998935551122",
    "consent": True,
    "context": {"profile": "C21", "ral": "8017", "area": 180},
}

# --- So'rovlar ----------------------------------------------------------------------------


def test_lead_from_configurator(operator_api, make_order):
    """So'rov, unga ulangan zakaz va bajarilgach o'zi almashadigan holat."""
    assert Api().post("/public/leads", LEAD) == {"status": "new"}
    Api().post("/public/leads", LEAD | {"website": "spam"})
    leads = operator_api.get("/staff/leads?source=configurator_3d")
    lead = leads["items"][0]
    assert (leads["count"], lead["order"]) == (1, None)
    assert lead["context"]["ral"] == "8017"
    assert operator_api.get("/staff/dashboard")["pending"]["leads"] == 1

    path = f"/staff/leads/{lead['id']}"
    assert operator_api.patch(path, {"status": "contacted"})["status"] == "contacted"
    order = make_order(client_phone=LEAD["client_phone"], done=False)
    lead = operator_api.get(path)
    assert (lead["status"], lead["order"]["id"]) == ("ordered", order["id"])
    assert lead["order"]["payment_status"] == "unpaid"
    finish(operator_api, order)
    assert operator_api.get("/staff/leads?status=completed")["items"][0]["id"] == lead["id"]
    assert operator_api.get("/staff/statistics")["leads"]["ordered"] == 1


def test_lead_keeps_parts_list(operator_api):
    """Mahsulotlar ro'yxati uzun bo'lsa ham operatorga to'liq, qatorma-qator boradi."""
    note = "\n".join(f"Detal {number} (1 m): {number} dona" for number in range(100))
    Api().post("/public/leads", LEAD | {"note": note})
    assert operator_api.get("/staff/leads")["items"][0]["note"] == note


def test_order_from_lead_keeps_house_note(operator_api, make_order):
    """3D dan yaratilgan zakaz: uy va listlar kesimi izohda to'liq qoladi, so'rovga ulanadi."""
    Api().post("/public/leads", LEAD)
    lead = operator_api.get("/staff/leads")["items"][0]
    order = make_order(client_phone=LEAD["client_phone"], done=False)
    note = "Uy 13 × 13 m\n" + "a" * 3900
    path = f"/staff/orders/{order['id']}"
    assert operator_api.patch(path, {"note": note})["note"] == note
    assert operator_api.get(path)["lead_id"] == lead["id"]


def test_public_lead_limits(seeded):
    error = Api().error
    assert error("post", "/public/leads", LEAD | {"note": "a" * 4001}, status=422)
    assert error("post", "/public/leads", LEAD | {"consent": False}, status=422)
    big = LEAD | {"context": {"note": "a" * 5000}}
    assert error("post", "/public/leads", big, status=422) == "validation_error"
    nul = LEAD | {"context": {"note": "a\x00"}}
    assert error("post", "/public/leads", nul, status=422) == "validation_error"
    for _ in range(5):
        Api().post("/public/leads", LEAD)
    assert error("post", "/public/leads", LEAD, status=429) == "too_many_requests"


def test_staff_lists_ordering(operator_api, make_order):
    for name, phone in (("Botir", "+998935550002"), ("Aziz", "+998935550001")):
        Api().post("/public/leads", LEAD | {"client_name": name, "client_phone": phone})
    make_order(amount=5_000_000, client_name="Yusuf")
    make_order(amount=9_000_000, client_name="Akmal", done=False)

    def names(path):
        return [row["client_name"] for row in operator_api.get(path)["items"]]

    assert names("/staff/leads?ordering=client_name") == ["Aziz", "Botir"]
    assert names("/staff/leads?search=azi") == ["Aziz"]
    assert names("/staff/orders?ordering=-total_amount") == ["Akmal", "Yusuf"]
    assert names("/staff/orders?ordering=client_name") == ["Akmal", "Yusuf"]
    assert names("/staff/orders?ordering=number") == ["Yusuf", "Akmal"]


# --- Zakaz qoidalari ----------------------------------------------------------------------


def test_order_rules(make_order, operator_api):
    order = make_order(done=False)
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


def test_payment_retry_is_not_doubled(make_order, operator_api):
    order = make_order(done=False)
    for _ in range(2):
        result = pay(operator_api, order, 1_000_000, key="tolov-kaliti-1")
    assert (result["paid_amount"], len(result["payments"])) == (1_000_000, 1)
    body = {"amount": 2_000_000, "method": "cash"}
    path = f"/staff/orders/{order['id']}/payments"
    assert operator_api.error("post", path, body, key="tolov-kaliti-1") == "idempotency_conflict"


def test_order_and_payment_without_key(make_order, operator_api):
    """Kalit bu yerda ixtiyoriy, javob baribir bir xil ko'rinishda."""
    order = make_order(done=False)
    body = {"amount": 1_000_000, "method": "cash"}
    path = f"/api/v1/staff/orders/{order['id']}/payments"
    response = operator_api.client.post(path, body, content_type="application/json")
    assert response.status_code == 200
    assert response.json().keys() == order.keys()
    assert response.json()["client_name"] == "Mijoz"


def test_order_shows_and_changes_usta(usta, make_usta, make_order, operator_api, rate):
    rate(250)
    order = make_order(done=False, usta_id=str(usta.pk))
    assert (order["usta_name"], order["coin_amount"]) == ("Jasur Karimov", None)
    assert order["expected_coins"] == 250_000
    path = f"/staff/orders/{order['id']}"
    olim = make_usta("Olim", "Aliyev")
    assert operator_api.patch(path, {"usta_id": str(olim.pk)})["usta_name"] == "Olim Aliyev"
    assert operator_api.patch(path, {"note": "x"})["usta_id"] == str(olim.pk)
    assert operator_api.patch(path, {"usta_id": None})["usta_name"] is None
    unknown = {"usta_id": order["id"]}
    assert operator_api.error("patch", path, unknown, status=404) == "usta_not_found"


def test_order_filters(make_order, operator_api):
    make_order()
    make_order(done=False, category="stellaj", client_name="Anvar")
    for query, count in {
        "status=completed": 1,
        "payment_status=paid": 1,
        "payment_status=unpaid": 1,
        "payment_status=partial": 0,
        "search=anvar": 1,
        "limit=1": 2,
    }.items():
        assert operator_api.get(f"/staff/orders?{query}")["count"] == count, query


def test_order_without_usta_gives_no_coins(usta, make_order, rate):
    """Usta tanlanmagan: uning o'z telefoniga yozilgan zakaz ham coin bermaydi."""
    rate(250)
    order = make_order(client_phone=usta.user.phone, service_amount=2_000_000)
    assert (order["status"], order["total_amount"]) == ("completed", 12_000_000)
    assert not CoinEntry.objects.exists()


# --- Zakaz uchun coin ---------------------------------------------------------------------


@pytest.fixture
def rate():
    def set_rate(bps, category="profnastil"):
        ProductCategory.objects.filter(code=category).update(cashback_bps=bps)

    return set_rate


def coins_of(usta):
    return Wallet.objects.get(usta=usta).balance


def test_coins_come_when_order_is_done_and_paid(usta, usta_api, make_order, operator_api, rate):
    rate(250)
    order = make_order(done=False, usta_id=str(usta.pk), service_amount=2_000_000)
    path = f"/staff/orders/{order['id']}"
    for status in ("confirmed", "in_production", "completed"):
        operator_api.post(f"{path}/transition", {"status": status})
    pay(operator_api, order, 11_999_999)
    assert coins_of(usta) == 0
    done = pay(operator_api, order, 1, key="oxirgi-tolov")
    assert done["coin_amount"] == coins_of(usta) == 250_000  # yetkazish hisobga kirmaydi
    pay(operator_api, order, 1, key="oxirgi-tolov")
    assert coins_of(usta) == 250_000

    entry = usta_api.get("/usta/wallet/entries")["items"][0]
    assert (entry["kind"], entry["comment"]) == ("grant", f"Zakaz {order['number']}")
    assert operator_api.get("/staff/coin-grants")["items"][0]["amount"] == 250_000


def test_coins_when_paid_before_done(usta, make_order, operator_api, rate):
    """Har mahsulot o'z foizi bilan, kasr tashlanadi. Keyingi foiz o'zgarishi ta'sir qilmaydi."""
    rate(333)
    order = make_order(amount=1_001, done=False, usta_id=str(usta.pk))
    pay(operator_api, order, 1_001)
    assert coins_of(usta) == 0
    for status in ("confirmed", "in_production", "completed"):
        operator_api.post(f"/staff/orders/{order['id']}/transition", {"status": status})
    assert coins_of(usta) == 33
    rate(1_000)
    assert operator_api.get(f"/staff/orders/{order['id']}")["coin_amount"] == 33


def test_no_coins_for_cancelled_or_zero_rate(usta, make_order, operator_api, rate):
    order = make_order(usta_id=str(usta.pk))
    assert order["coin_amount"] == 0
    rate(250)
    order = make_order(done=False, usta_id=str(usta.pk))
    pay(operator_api, order, 10_000_000)
    operator_api.post(f"/staff/orders/{order['id']}/transition", {"status": "cancelled"})
    assert not CoinEntry.objects.exists()


def test_return_takes_coins_back(usta, make_order, operator_api, admin_api, rate, grant):
    rate(250)
    order = make_order(usta_id=str(usta.pk))
    rate(900)  # qaytarish berilgan paytdagi foiz bo'yicha
    return_goods(order, 4_000_000, operator_api, admin_api)
    assert coins_of(usta) == 150_000
    grant(usta, -100_000)  # usta coinining bir qismi endi yo'q
    return_goods(order, 6_000_000, operator_api, admin_api)
    assert coins_of(usta) == 0
    assert operator_api.get(f"/staff/orders/{order['id']}")["coin_amount"] == 100_000


def test_return_that_closes_debt_gives_coins(usta, make_order, operator_api, admin_api, rate):
    """Qarz qaytgan tovar hisobidan yopildi: coin faqat qolgan tovar uchun."""
    rate(250)
    order = make_order(done=False, usta_id=str(usta.pk))
    for status in ("confirmed", "in_production", "completed"):
        operator_api.post(f"/staff/orders/{order['id']}/transition", {"status": status})
    pay(operator_api, order, 6_000_000)
    return_goods(order, 4_000_000, operator_api, admin_api)
    assert coins_of(usta) == 150_000


# --- Qaytarish ----------------------------------------------------------------------------


def return_goods(order, amount, operator_api, admin_api):
    item = operator_api.get(f"/staff/orders/{order['id']}")["items"][0]
    body = {"items": [{"order_item_id": item["id"], "amount": amount}], "reason": "Yaroqsiz"}
    request = operator_api.post(f"/staff/orders/{order['id']}/returns", body)
    operator_api.post(f"/staff/returns/{request['id']}/approve", status=403)
    admin_api.post(f"/staff/returns/{request['id']}/approve")
    return request


def test_return_reduces_sales(make_order, operator_api, admin_api):
    order = make_order(service_amount=1_000_000)
    return_goods(order, 4_000_000, operator_api, admin_api)
    assert operator_api.get("/staff/dashboard")["month"]["sales_amount"] == 7_000_000
    assert operator_api.get(f"/staff/orders/{order['id']}")["status"] == "completed"
    return_goods(order, 6_000_000, operator_api, admin_api)
    order = operator_api.get(f"/staff/orders/{order['id']}")
    assert (order["status"], order["returned_amount"]) == ("returned", 10_000_000)


def test_cannot_return_more_than_bought(make_order, operator_api, admin_api):
    order = make_order()
    return_goods(order, 9_000_000, operator_api, admin_api)
    item = order["items"][0]["id"]
    body = {"items": [{"order_item_id": item, "amount": 1_000_001}], "reason": "Yaroqsiz"}
    path = f"/staff/orders/{order['id']}/returns"
    assert operator_api.error("post", path, body) == "return_too_large"
