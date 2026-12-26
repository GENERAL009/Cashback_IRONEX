"""Hamyon va admin beradigan coin: docs/02-biznes-qoidalar.md."""

from datetime import timedelta

import pytest
from django.db import DatabaseError, transaction
from django.utils import timezone

from modules.core.errors import AppError
from modules.loyalty.models import CoinEntry, CoinGrant, Wallet
from modules.loyalty.services import find_wallet_mismatches, post_coins
from modules.notifications.models import OutboxEvent
from modules.notifications.services import dispatch_next
from tests.conftest import Api, run_together

# --- Hamyon -------------------------------------------------------------------------------


def test_same_key_posts_coins_once(usta):
    for _ in range(2):
        post_coins(usta_id=usta.pk, amount=500, kind="grant", idempotency_key="accrual:1")
    assert Wallet.objects.get(usta=usta).balance == 500
    assert CoinEntry.objects.count() == 1


def test_same_key_for_other_operation_is_rejected(usta):
    post_coins(usta_id=usta.pk, amount=500, kind="grant", idempotency_key="k")
    with pytest.raises(AppError, match="boshqa amal"):
        post_coins(usta_id=usta.pk, amount=900, kind="grant", idempotency_key="k")


def test_cannot_spend_more_than_balance(usta):
    with pytest.raises(AppError, match="yetarli emas"):
        post_coins(usta_id=usta.pk, amount=-1, kind="gift_purchase", idempotency_key="buy:1")
    assert Wallet.objects.get(usta=usta).balance == 0


def test_database_blocks_editing_history(usta, grant):
    grant(usta, 100)
    for model in (CoinGrant, CoinEntry):
        for change in (lambda rows: rows.update(amount=999), lambda rows: rows.delete()):
            with pytest.raises(DatabaseError), transaction.atomic():
                change(model.objects.all())


# --- Coin berish --------------------------------------------------------------------------


def test_admin_grants_coins(usta, usta_api, admin_api, grant):
    """Coin, bosqich, xabar va tarix bitta amalda."""
    result = grant(usta, 1_600_000, "Dekabr savdosi uchun")
    assert (result["usta_name"], result["amount"]) == ("Jasur Karimov", 1_600_000)
    me = usta_api.get("/usta/me")
    assert (me["coin_balance"], me["level"]["name"]) == (1_600_000, "Kumush")
    assert me["next_level"]["remaining"] == 1_400_000
    assert usta_api.get("/usta/gift-claims")["items"] == []  # bosqich sovg'a bermaydi
    entry = usta_api.get("/usta/wallet/entries?direction=in")["items"][0]
    assert (entry["kind"], entry["comment"]) == ("grant", "Dekabr savdosi uchun")
    log = admin_api.get("/staff/audit-log?action=coins.")["items"][0]
    assert (log["object_label"], log["after"]["balance"]) == ("Jasur Karimov", 1_600_000)

    while dispatch_next():
        pass
    assert set(OutboxEvent.objects.values_list("status", flat=True)) == {"sent"}
    inbox = usta_api.get("/usta/notifications")["items"]
    texts = {message["type"]: message["text"] for message in inbox}
    assert texts == {
        "coins.granted": "Sizga 1 600 000 coin berildi. Sabab: Dekabr savdosi uchun",
        "level.reached": "Tabriklaymiz! Endi bosqichingiz: Kumush.",
    }


def test_only_admin_grants_coins(usta, usta_api, operator_api, admin_api, grant):
    path = f"/staff/ustas/{usta.pk}/coin-grants"
    body = {"amount": 100, "reason": "Savdo uchun"}
    operator_api.post(path, body, status=403)
    usta_api.post(path, body, status=403)
    Api().post(path, body, status=401)
    assert not CoinGrant.objects.exists()
    grant(usta, 100)
    assert operator_api.get("/staff/coin-grants")["count"] == 1  # tarixni operator ham ko'radi
    usta_api.get("/staff/coin-grants", status=403)


def test_grant_is_validated(usta, admin_api, grant):
    grant(usta, 0, status=422)
    grant(usta, 100, reason=" ", status=422)
    grant(usta, 10**11, status=422)
    missing = f"/staff/ustas/{CoinGrant().pk}/coin-grants"
    body = {"amount": 100, "reason": "Savdo uchun"}
    assert admin_api.error("post", missing, body, status=404) == "not_found"
    without_key = admin_api.client.post(
        f"/api/v1/staff/ustas/{usta.pk}/coin-grants", body, content_type="application/json"
    )
    assert without_key.status_code == 422
    assert not CoinGrant.objects.exists()


def test_grant_retry_is_not_doubled(usta, grant):
    first = grant(usta, 5_000, key="bir-xil-kalit")
    assert grant(usta, 5_000, key="bir-xil-kalit") == first
    assert Wallet.objects.get(usta=usta).balance == 5_000
    error = grant(usta, 9_000, key="bir-xil-kalit", status=409)["error"]
    assert error["code"] == "idempotency_conflict"
    assert CoinGrant.objects.count() == 1


def test_wrong_grant_is_taken_back(usta, usta_api, grant):
    grant(usta, 3_500_000)
    result = grant(usta, -2_600_000, "Adashib yozilgan")
    assert result["amount"] == -2_600_000
    me = usta_api.get("/usta/me")
    assert (me["coin_balance"], me["level"]["name"]) == (900_000, "Bronza")
    assert grant(usta, -900_001, status=409)["error"]["code"] == "insufficient_coins"
    assert usta_api.get("/usta/me")["coin_balance"] == 900_000  # xato amaldan iz qolmaydi
    kinds = [row["kind"] for row in usta_api.get("/usta/wallet/entries")["items"]]
    assert kinds == ["adjustment", "grant"]
    while dispatch_next():
        pass
    titles = [row["title"] for row in usta_api.get("/usta/notifications")["items"]]
    assert sorted(titles) == [
        "Bosqich tushdi",
        "Coin berildi",
        "Hisob tuzatildi",
        "Yangi bosqich",
    ]
    assert find_wallet_mismatches() == []


def test_grant_history(usta, make_usta, admin_api, grant):
    olim = make_usta("Olim", "Aliyev")
    grant(usta, 300)
    grant(olim, 100)
    grant(usta, 200)

    def amounts(query):
        return [row["amount"] for row in admin_api.get(f"/staff/coin-grants?{query}")["items"]]

    assert amounts("") == [200, 100, 300]
    assert amounts("ordering=amount") == [100, 200, 300]
    assert amounts(f"usta_id={olim.pk}") == amounts("search=olim aliyev") == [100]
    assert amounts(f"search={usta.user.phone[4:]}") == [200, 300]
    today = timezone.localdate()
    assert len(amounts(f"date_from={today}&date_to={today}")) == 3
    assert amounts(f"date_from={today + timedelta(days=1)}") == []
    row = admin_api.get("/staff/coin-grants")["items"][0]
    assert (row["created_by_name"], row["usta_phone"]) == ("+998907654322", usta.user.phone)
    listed = admin_api.get("/staff/ustas?ordering=-coins_granted")["items"]
    assert [row["coins_granted"] for row in listed] == [500, 100]


def test_old_cashback_stays_in_wallet(usta, usta_api, admin_api):
    """Avtomatik cashback davridan qolgan yozuvlar balansda, tarixda va jami coinda ko'rinadi."""
    for amount, kind in ((900, "cashback"), (-200, "cashback_reversal"), (50, "promo")):
        post_coins(usta_id=usta.pk, amount=amount, kind=kind, idempotency_key=kind)
    assert usta_api.get("/usta/me")["coin_balance"] == 750
    assert usta_api.get("/usta/wallet/entries")["count"] == 3
    assert admin_api.get(f"/staff/ustas/{usta.pk}")["coins_granted"] == 700


@pytest.mark.django_db(transaction=True)
def test_parallel_grants(usta, admin):
    """Bir kalit bilan to'rt so'rov bitta amal. Ikki tuzatish balansni manfiy qilolmaydi."""
    path = f"/api/v1/staff/ustas/{usta.pk}/coin-grants"

    def send(amount, key):
        api = Api(admin)
        body = {"amount": amount, "reason": "Savdo uchun"}
        headers = {"Idempotency-Key": key}
        return lambda: api.client.post(path, body, content_type="application/json", headers=headers)

    assert run_together([send(100, "bir-xil-kalit") for _ in range(4)]) == [200] * 4
    assert CoinGrant.objects.count() == 1
    minus = [send(-100, f"tuzatish-{number}") for number in range(3)]
    assert sorted(run_together(minus)) == [200, 409, 409]
    assert Wallet.objects.get(usta=usta).balance == 0
    assert find_wallet_mismatches() == []
