import uuid

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile

from modules.loyalty.models import Wallet
from modules.loyalty.services import post_coins
from modules.notifications.models import Notification
from modules.notifications.services import dispatch_next
from modules.rewards.models import Gift, GiftClaim
from modules.rewards.services import grant_roulette_gift
from tests.conftest import Api, run_together

PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 32


def give(usta, amount):
    post_coins(usta_id=usta.pk, amount=amount, kind="adjustment", idempotency_key=f"give:{usta.pk}")


@pytest.fixture
def pech(seeded):
    return Gift.objects.create(name="Mikroto'lqinli pech", coin_price=900_000, stock=1)


def balance(usta):
    return Wallet.objects.get(usta=usta).balance


def test_shop_from_purchase_to_delivery(usta, usta_api, operator_api, pech):
    give(usta, 1_000_000)
    result = usta_api.post(f"/usta/gifts/{pech.pk}/buy", key="sotib-olish-1")
    assert result["coin_balance"] == 100_000
    assert usta_api.post(f"/usta/gifts/{pech.pk}/buy", key="sotib-olish-1") == result
    assert usta_api.get("/usta/gifts")["items"][0]["available"] == 0

    path = f"/staff/gift-claims/{result['claim']['id']}"
    assert operator_api.error("post", f"{path}/ready") == "invalid_status"
    operator_api.post(f"{path}/approve")
    assert "pickup_code" not in operator_api.post(f"{path}/ready")

    claim = usta_api.get("/usta/gift-claims")["items"][0]
    code = claim["pickup_code"]
    assert claim["qr_payload"] == f"{claim['id']}:{code}"
    assert code not in GiftClaim.objects.get().pickup_code
    wrong = {"code": "000000" if code != "000000" else "111111"}
    code_error = operator_api.error("post", f"{path}/deliver", wrong, status=422)
    assert code_error == "invalid_pickup_code"
    assert operator_api.post(f"{path}/deliver", {"code": code})["status"] == "delivered"
    pech.refresh_from_db()
    assert (pech.stock, pech.reserved) == (0, 0)
    assert usta_api.get("/usta/gift-claims")["items"][0]["pickup_code"] is None
    while dispatch_next():
        pass


def test_pickup_code_cannot_be_guessed(usta, usta_api, operator_api, pech):
    give(usta, 900_000)
    claim_id = usta_api.post(f"/usta/gifts/{pech.pk}/buy")["claim"]["id"]
    path = f"/staff/gift-claims/{claim_id}"
    operator_api.post(f"{path}/approve")
    operator_api.post(f"{path}/ready")
    code = usta_api.get("/usta/gift-claims")["items"][0]["pickup_code"]
    wrong = {"code": "000000" if code != "000000" else "111111"}
    for _ in range(5):
        operator_api.post(f"{path}/deliver", wrong, status=422)
    operator_api.post(f"{path}/deliver", {"code": code}, status=429)


@pytest.mark.parametrize("action", ["reject", "cancel"])
def test_refund(usta, usta_api, operator_api, pech, action):
    give(usta, 900_000)
    claim_id = usta_api.post(f"/usta/gifts/{pech.pk}/buy")["claim"]["id"]
    path = f"/staff/gift-claims/{claim_id}"
    if action == "cancel":
        operator_api.post(f"{path}/approve")
    operator_api.post(f"{path}/{action}", {"reason": "Omborda yo'q"})
    assert balance(usta) == 900_000
    pech.refresh_from_db()
    assert (pech.stock, pech.reserved) == (1, 0)
    assert operator_api.error("post", f"{path}/{action}", {"reason": "Yana"}) == "invalid_status"


def test_cannot_buy(usta, usta_api, pech):
    path = f"/usta/gifts/{pech.pk}/buy"
    assert usta_api.error("post", path) == "insufficient_coins"
    pech.refresh_from_db()
    assert pech.reserved == 0
    free = Gift.objects.create(name="Faqat ruletka uchun", stock=1)
    usta_api.post(f"/usta/gifts/{free.pk}/buy", status=404)
    response = usta_api.client.post(f"/api/v1{path}", content_type="application/json")
    assert response.status_code == 422  # Idempotency-Key majburiy


def test_old_level_gift_with_substitute(usta, usta_api, operator_api, make_usta):
    """Bosqichlar sovg'a bergan davrda ochilgani ustada qoladi va berilaveradi."""
    empty = Gift.objects.create(name="Ish kiyimi", stock=0)
    other = Gift.objects.create(name="Etik", stock=1)
    GiftClaim.objects.create(
        usta=usta, gift=empty, source="level", source_id=uuid.uuid4(), status="unlocked"
    )
    claim = usta_api.get("/usta/gift-claims")["items"][0]
    Api(make_usta("Olim").user).post(f"/usta/gift-claims/{claim['id']}/request", status=404)
    usta_api.post(f"/usta/gift-claims/{claim['id']}/request")

    path = f"/staff/gift-claims/{claim['id']}"
    assert operator_api.error("post", f"{path}/approve") == "out_of_stock"
    body = {"substitute_gift_id": str(other.pk)}
    assert operator_api.post(f"{path}/approve", body)["gift_name"] == "Etik"
    # Bepul sovg'a bekor qilinsa yo'qolmaydi
    result = operator_api.post(f"{path}/cancel", {"reason": "Xato"})
    assert (result["status"], result["gift_name"]) == ("unlocked", "Ish kiyimi")
    other.refresh_from_db()
    assert other.reserved == 0


def test_gift_admin(admin_api, operator_api, settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path
    upload = operator_api.client.post(
        "/api/v1/staff/media", {"file": SimpleUploadedFile("a.exe", PNG)}
    )
    assert upload.status_code == 200
    assert upload.json()["url"].endswith(".png")
    svg = SimpleUploadedFile("a.png", b"<svg onload=alert(1)>")
    assert operator_api.client.post("/api/v1/staff/media", {"file": svg}).status_code == 422

    body = {"name": "Pech", "coin_price": 900_000, "stock": 3, "image_id": upload.json()["id"]}
    operator_api.post("/staff/gifts", body, status=403)
    gift = admin_api.post("/staff/gifts", body)
    assert gift["image_url"] == upload.json()["url"]
    Gift.objects.update(reserved=2)
    path = f"/staff/gifts/{gift['id']}"
    assert admin_api.error("patch", path, {"stock": 1}, status=422) == "stock_below_reserved"
    assert admin_api.patch(path, {"stock": 5})["available"] == 3


@pytest.mark.django_db(transaction=True)
def test_last_gift_goes_to_one_usta(make_usta, pech):
    """Ikki usta bir vaqtda: bittasi oladi, ikkinchisining coini yechilmaydi."""
    ustas = [make_usta("Jasur"), make_usta("Olim")]
    for usta in ustas:
        give(usta, 900_000)
    statuses = run_together(
        [
            lambda usta=usta: Api(usta.user).client.post(
                f"/api/v1/usta/gifts/{pech.pk}/buy", headers={"Idempotency-Key": "k" * 10}
            )
            for usta in ustas
        ]
    )
    assert sorted(statuses) == [200, 409]
    assert sorted(balance(usta) for usta in ustas) == [0, 900_000]


@pytest.mark.django_db(transaction=True)
def test_same_key_in_parallel_buys_once(usta, seeded):
    gift = Gift.objects.create(name="Etik", coin_price=100, stock=10)
    give(usta, 1000)
    statuses = run_together(
        [
            lambda: Api(usta.user).client.post(
                f"/api/v1/usta/gifts/{gift.pk}/buy", headers={"Idempotency-Key": "bir-xil-kalit"}
            )
        ]
        * 4
    )
    assert statuses == [200] * 4
    assert balance(usta) == 900


def test_delete_gift(usta, admin_api, operator_api):
    unused = Gift.objects.create(name="Etik", stock=1)
    assert operator_api.client.delete(f"/api/v1/staff/gifts/{unused.pk}").status_code == 403
    assert admin_api.client.delete(f"/api/v1/staff/gifts/{unused.pk}").status_code == 204
    log = admin_api.get("/staff/audit-log?action=gift.deleted")["items"]
    assert log[0]["object_label"] == "Etik"
    used = Gift.objects.create(name="Pech", stock=1)
    grant_roulette_gift(usta_id=usta.pk, gift_id=used.pk, source_id=uuid.uuid4())
    response = admin_api.client.delete(f"/api/v1/staff/gifts/{used.pk}")
    assert (response.status_code, response.json()["error"]["code"]) == (409, "gift_in_use")
    assert Gift.objects.filter(pk=used.pk).exists()


def test_claims_search_and_ordering(make_usta, pech, operator_api):
    gift = Gift.objects.create(name="Etik", coin_price=100, stock=10)
    for name, item in (("Olim", pech), ("Anvar", gift)):
        usta = make_usta(name)
        give(usta, 900_000)
        Api(usta.user).post(f"/usta/gifts/{item.pk}/buy")

    def names(query):
        items = operator_api.get(f"/staff/gift-claims?{query}")["items"]
        return [item["usta_name"].split()[0] for item in items]

    assert names("ordering=usta_name") == ["Anvar", "Olim"]
    assert names("ordering=-gift_name") == ["Olim", "Anvar"]
    assert names("ordering=coin_spent") == ["Anvar", "Olim"]
    assert names("search=etik") == ["Anvar"]
    assert names("search=olim karimov") == ["Olim"]


def test_inbox(usta, usta_api, admin_api, operator_api, pech):
    give(usta, 900_000)
    admin_api.patch("/staff/settings", {"pickup_address": "IRONEX ofisi"})
    bought = usta_api.post(f"/usta/gifts/{pech.pk}/buy")["claim"]
    assert (bought["pickup_address"], bought["pickup_hours"]) == ("IRONEX ofisi", "")
    path = f"/staff/gift-claims/{bought['id']}"
    operator_api.post(f"{path}/approve")
    operator_api.post(f"{path}/ready")
    while dispatch_next():
        pass
    inbox = usta_api.get("/usta/notifications?limit=1")
    message = inbox["items"][0]
    assert (inbox["count"], inbox["unread_count"], len(inbox["items"])) == (2, 2, 1)
    assert (message["type"], message["title"]) == ("gift.ready", "Sovg'angiz tayyor")
    code = usta_api.get(f"/usta/gift-claims/{bought['id']}")["pickup_code"]
    # Topshirish kodi bazada ochiq saqlanmaydi
    assert not Notification.objects.filter(text__contains=code).exists()
    usta_api.post("/usta/notifications/read", status=204)
    assert usta_api.get("/usta/notifications")["unread_count"] == 0


def test_open_claims_filter(usta, operator_api, seeded):
    gift = Gift.objects.create(name="Etik", stock=1)
    for status in GiftClaim.Status.values:
        GiftClaim.objects.create(usta=usta, gift=gift, source="shop", status=status)

    def statuses(query):
        items = operator_api.get(f"/staff/gift-claims?{query}")["items"]
        return sorted(item["status"] for item in items)

    assert statuses("status=open") == ["approved", "ready", "requested"]
    assert statuses("status=approved") == ["approved"]
    assert len(statuses("")) == len(GiftClaim.Status.values)
    error = operator_api.get("/staff/gift-claims?status=yopiq", status=422)["error"]
    assert error["code"] == "validation_error"
    assert "status" in str(error["fields"])
