from datetime import timedelta

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone

from modules.applications.models import Application, TelegramToken
from modules.applications.services import (
    ContactResult,
    confirm_contact,
    expire_unconfirmed,
    open_token,
    release_stale_claims,
)
from modules.catalog import services as catalog
from modules.catalog.models import MediaAsset
from modules.core.services import set_bot_username
from modules.crm.models import Usta
from modules.identity.models import TelegramAccount
from modules.identity.services import link_by_token
from modules.notifications.services import dispatch_next
from tests.conftest import Api

PHONE = "+998901112233"
FORM = {
    "first_name": "Jasur",
    "last_name": "Karimov",
    "phone": PHONE,
    "region": "Toshkent viloyati",
    "district": "Zangiota",
    "experience_years": 6,
    "specialties": ["profnastil", "tom"],
    "consent": True,
}


@pytest.fixture
def bot(seeded):
    set_bot_username("ironex_bot")


def apply(channel="phone", **fields):
    return Api().post("/public/applications", FORM | {"channel": channel} | fields)


def start(response, telegram_id=555):
    token = response["telegram_url"].split("start=")[1]
    assert len(token) <= 64  # Telegram cheklovi
    open_token(token, telegram_id)


def send_contact(phone=PHONE, telegram_id=555, owner=555):
    return confirm_contact(telegram_id=telegram_id, contact_user_id=owner, contact_phone=phone)


def status_of(response):
    return Api().get(f"/public/applications/{response['status_token']}")["status"]


def test_phone_application_becomes_usta(seeded, operator_api):
    response = apply()
    assert (response["status"], response["telegram_url"]) == ("new", None)
    item = operator_api.get("/staff/applications?status=new")["items"][0]
    path = f"/staff/applications/{item['id']}"
    assert operator_api.error("post", f"{path}/approve") == "invalid_status"
    operator_api.post(f"{path}/claim")
    assert status_of(response) == "new"
    result = operator_api.post(f"{path}/approve", {"district": "Chilonzor"})
    assert status_of(response) == "approved"

    usta = Usta.objects.get(pk=result["usta_id"])
    assert usta.referral_code.startswith("JASUR-")
    me = Api(usta.user).get("/usta/me")
    assert (me["coin_balance"], me["ball"], me["level"]["name"]) == (0, 0, "Bronza")
    assert me["spins_available"] == 1
    assert me["next_level"] == {
        "name": "Kumush",
        "rate_bps": 250,
        "min_ball": 5000,
        "remaining": 5000,
    }
    assert usta.district == "Chilonzor"
    while dispatch_next():
        pass


def test_telegram_confirmation(bot, operator_api):
    response = apply("telegram")
    assert response["status"] == "awaiting_telegram"
    start(response)
    assert send_contact("998901112233") == ContactResult.CONFIRMED
    assert status_of(response) == "new"
    item = operator_api.get("/staff/applications?verification=telegram_ok")["items"][0]
    operator_api.post(f"/staff/applications/{item['id']}/claim")
    operator_api.post(f"/staff/applications/{item['id']}/approve")
    assert TelegramAccount.objects.get(telegram_id=555).user.phone == PHONE


def test_other_persons_contact_is_rejected(bot):
    start(apply("telegram"))
    for owner in (777, None):
        assert send_contact(owner=owner) == ContactResult.NOT_OWN_CONTACT
    assert Application.objects.get().status == "awaiting_telegram"


def test_phone_mismatch_goes_to_operator_without_link(bot, operator_api):
    start(apply("telegram"))
    assert send_contact("+79161234567") == ContactResult.MISMATCH
    item = operator_api.get("/staff/applications?verification=phone_mismatch")["items"][0]
    assert item["telegram_phone"] == "+79161234567"
    operator_api.post(f"/staff/applications/{item['id']}/claim")
    operator_api.post(f"/staff/applications/{item['id']}/approve")
    assert not TelegramAccount.objects.exists()


def test_link_opened_by_one_telegram_is_closed_for_others(bot):
    response = apply("telegram")
    start(response, 555)
    start(response, 777)
    assert send_contact("+998907770077", 777, 777) == ContactResult.MISMATCH
    assert Application.objects.get().verification == "none"


def test_expired_link_still_confirms_own_phone(bot):
    response = apply("telegram")
    past = timezone.now() - timedelta(minutes=31)
    Application.objects.update(created_at=past)
    TelegramToken.objects.update(expires_at=past)
    expire_unconfirmed()
    start(response)
    assert send_contact() == ContactResult.CONFIRMED
    application = Application.objects.get()
    assert (application.status, application.verification) == ("new", "telegram_ok")
    # Tasdiqlangan arizani begona kontakt buzolmaydi
    start(apply("telegram"), 777)
    assert send_contact("+998907770077", 777, 777) == ContactResult.MISMATCH
    application.refresh_from_db()
    assert application.verification == "telegram_ok"


def test_contact_without_application(bot):
    assert send_contact() == ContactResult.UNKNOWN


def test_unconfirmed_application_moves_to_invoice(bot):
    response = apply("telegram")
    assert expire_unconfirmed() == 0
    past = timezone.now() - timedelta(minutes=31)
    Application.objects.update(created_at=past)
    TelegramToken.objects.update(expires_at=past)
    assert expire_unconfirmed() == 1
    application = Application.objects.get()
    assert (application.status, application.channel) == ("new", "phone")
    assert status_of(response) == "new"


def test_existing_phone_is_not_revealed(bot, usta, operator_api):
    fresh = apply("telegram")
    for phone in (usta.user.phone, PHONE):  # usta bor, faol ariza bor
        again = apply("telegram", phone=phone)
        assert again.keys() == fresh.keys()
        assert again["status"] == fresh["status"]
        assert len(again["status_token"]) == len(fresh["status_token"])
        assert status_of(again) == "awaiting_telegram"
    assert Application.objects.count() == 1


def test_usta_can_switch_to_phone(bot):
    apply("telegram")
    apply("phone", first_name="Begona")
    application = Application.objects.get()
    assert (application.status, application.first_name) == ("new", "Jasur")


def test_bot_without_token_falls_back_to_phone(seeded):
    assert apply("telegram")["status"] == "new"


def test_spam_is_ignored(seeded):
    assert apply(website="http://spam")["status"] == "new"
    assert not Application.objects.exists()


def test_consent_is_required(seeded):
    body = FORM | {"channel": "phone", "consent": False}
    assert Api().error("post", "/public/applications", body, status=422) == "validation_error"


def test_two_operators(seeded, operator_api, admin_api):
    apply()
    path = f"/staff/applications/{Application.objects.get().pk}"
    operator_api.post(f"{path}/claim")
    assert admin_api.error("post", f"{path}/claim") == "claimed_by_other"
    assert release_stale_claims() == 0
    Application.objects.update(claimed_at=timezone.now() - timedelta(minutes=16))
    assert release_stale_claims() == 1
    admin_api.post(f"{path}/claim")
    assert operator_api.error("post", f"{path}/reject", {"reason": "other"}) == "claimed_by_other"


def test_unreachable_needs_three_calls_and_can_apply_again(seeded, operator_api):
    response = apply()
    path = f"/staff/applications/{Application.objects.get().pk}"
    reject = {"reason": "unreachable"}
    for _ in range(3):
        operator_api.post(f"{path}/claim")
        assert operator_api.error("post", f"{path}/reject", reject) == "not_enough_attempts"
        operator_api.post(f"{path}/no-answer")
    operator_api.post(f"{path}/claim")
    operator_api.post(f"{path}/reject", reject)
    assert status_of(response) == "rejected"

    apply()
    new = operator_api.get("/staff/applications?status=new")["items"][0]
    detail = operator_api.get(f"/staff/applications/{new['id']}")
    assert [row["reject_reason"] for row in detail["previous"]] == ["unreachable"]


def test_link_telegram_from_cabinet(bot, usta, usta_api, make_usta):
    url = usta_api.post("/usta/me/telegram-link")["telegram_url"]
    token = url.split("start=")[1]
    assert link_by_token(token, 999, "jasur")
    assert not link_by_token(token, 1000, "boshqa")
    assert usta_api.get("/usta/me")["telegram_linked"] is True
    # Bitta Telegram ikkinchi ustaga ulanmaydi
    other = Api(make_usta("Olim").user).post("/usta/me/telegram-link")["telegram_url"]
    assert not link_by_token(other.split("start=")[1], 999, "jasur")


def test_form_without_district(seeded, operator_api):
    form = {key: value for key, value in FORM.items() if key != "district"}
    Api().post("/public/applications", form | {"channel": "phone"})
    item = operator_api.get("/staff/applications")["items"][0]
    assert item["district"] == ""
    path = f"/staff/applications/{item['id']}"
    operator_api.post(f"{path}/claim")
    usta = Usta.objects.get(pk=operator_api.post(f"{path}/approve")["usta_id"])
    assert Api(usta.user).get("/usta/me")["district"] == ""


def test_list_ordering_and_region(seeded, operator_api):
    apply(first_name="Olim", region="Samarqand")
    apply(first_name="Anvar", phone="+998901112244")
    Application.objects.filter(first_name="Olim").update(verification="telegram_ok")

    def names(query):
        items = operator_api.get(f"/staff/applications?{query}")["items"]
        return [item["first_name"] for item in items]

    assert names("") == ["Olim", "Anvar"]
    assert names("ordering=first_name") == ["Anvar", "Olim"]
    assert names("ordering=-verification") == ["Olim", "Anvar"]
    assert names("region=Samarqand") == ["Olim"]
    operator_api.get("/staff/applications?ordering=phone", status=422)


ANSWERS = {
    "age": 34,
    "team_size": 4,
    "monthly_objects": 3,
    "work_areas": "Zangiota, Sirdaryo",
    "price_per_m2": 45_000,
    "warranty": "Ha, 2 yil",
    "reference_phones": ["+998901110011", "+998901110022"],
}
JPG = b"\xff\xd8\xff" + b"0" * 20
MP4 = b"\x00\x00\x00\x18ftypmp42" + b"0" * 20
HEIC = b"\x00\x00\x00\x18ftypheic" + b"0" * 20


def send_media(response, content, status=204):
    path = f"/api/v1/public/applications/{response['status_token']}/media"
    result = Api().client.post(path, {"file": SimpleUploadedFile("ish.bin", content)})
    assert result.status_code == status, result.content.decode()
    return result.json()["error"]["code"] if status != 204 else None


def detail(api):
    return api.get(f"/staff/applications/{Application.objects.get().pk}")


def test_operator_sees_work_answers(seeded, operator_api):
    apply(**ANSWERS)
    assert ANSWERS.items() <= detail(operator_api).items()


@pytest.mark.parametrize(
    "answer",
    [
        {"age": 15},
        {"team_size": 0},
        {"price_per_m2": 0},
        {"reference_phones": ["123"]},
        {"reference_phones": ["+998901110011"] * 3},
    ],
)
def test_wrong_work_answers(seeded, answer):
    body = FORM | {"channel": "phone"} | answer
    assert Api().error("post", "/public/applications", body, status=422) == "validation_error"


def test_application_media(seeded, operator_api):
    response = apply()
    send_media(response, JPG)
    send_media(response, MP4)
    media = detail(operator_api)["media"]
    assert [item["kind"] for item in media] == ["image", "video"]
    assert [item["url"].rsplit(".")[-1] for item in media] == ["jpg", "mp4"]


def test_wrong_media_is_rejected(seeded, monkeypatch):
    response = apply()
    assert send_media(response, b"<svg onload=alert(1)>", 422) == "invalid_media"
    assert send_media(response, HEIC, 422) == "invalid_media"
    monkeypatch.setattr(catalog, "MAX_VIDEO_BYTES", 10)
    assert send_media(response, MP4, 422) == "file_too_large"
    assert send_media({"status_token": "yolgon"}, JPG, 404) == "not_found"
    assert not MediaAsset.objects.exists()


def test_extra_media_is_dropped(seeded):
    response = apply()
    for _ in range(6):
        send_media(response, JPG)
    assert Application.objects.get().media.count() == 5


def test_media_does_not_reveal_phone(seeded, usta):
    """Band raqamga ham javob bir xil, lekin fayl saqlanmaydi va begona arizaga qo'shilmaydi."""
    apply()
    for phone in (usta.user.phone, PHONE):
        response = apply(phone=phone)
        send_media(response, JPG)
        assert send_media(response, b"matn", 422) == "invalid_media"
    assert not MediaAsset.objects.exists()


def test_closed_application_takes_no_media(seeded):
    response = apply()
    Application.objects.update(status="rejected")
    send_media(response, JPG)
    assert not MediaAsset.objects.exists()
