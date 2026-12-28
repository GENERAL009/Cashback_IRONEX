from datetime import timedelta

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone

from modules.applications.models import Application
from modules.applications.services import release_stale_claims
from modules.catalog import services as catalog
from modules.catalog.models import MediaAsset
from modules.crm.models import Usta
from modules.identity.models import LoginCode, User
from modules.notifications.services import dispatch_next
from tests.conftest import Api, enter_code, request_code, run_together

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


def apply(**fields):
    return Api().post("/public/applications", FORM | fields)


def log_in(phone=PHONE, status=200):
    LoginCode.objects.all().delete()  # keyingi kod uchun bir daqiqa kutilmaydi
    answer = enter_code(request_code(phone), status=status)
    return answer if status == 200 else answer["code"]


def claim(api, **filters):
    """Navbatdagi birinchi arizani oladi va manzilini qaytaradi."""
    application = Application.objects.filter(status="new", **filters).earliest("created_at")
    path = f"/staff/applications/{application.pk}"
    api.post(f"{path}/claim")
    return path


def status_of(response):
    return Api().get(f"/public/applications/{response['status_token']}")["status"]


def test_application_from_form_to_cabinet(seeded, operator_api):
    """Butun yo'l saytda: ariza, Invoice, usta telefoniga kelgan kod bilan kiradi."""
    assert log_in(status=403) == "not_registered"
    response = apply()
    item = operator_api.get("/staff/applications")["items"][0]
    assert item["phone_confirmed"] is False
    # Kod raqam egasiga boradi: kira olmasa ham, raqami tasdiqlandi
    assert log_in(status=403) == "application_pending"
    path = f"/staff/applications/{item['id']}"
    assert operator_api.get(path)["phone_confirmed"] is True
    operator_api.post(f"{path}/claim")
    result = operator_api.post(f"{path}/approve")
    assert status_of(response) == "approved"
    assert log_in()["role"] == "usta"

    assert operator_api.get(path)["existing_usta_id"] == result["usta_id"]
    while dispatch_next():
        pass
    inbox = Api(User.objects.get(phone=PHONE)).get("/usta/notifications")
    assert [message["type"] for message in inbox["items"]] == ["application.approved"]


def test_approved_usta_profile(seeded, operator_api):
    response = apply()
    assert response["status"] == "new"
    item = operator_api.get("/staff/applications?status=new")["items"][0]
    path = f"/staff/applications/{item['id']}"
    assert operator_api.error("post", f"{path}/approve") == "invalid_status"
    operator_api.post(f"{path}/claim")
    assert status_of(response) == "new"
    result = operator_api.post(f"{path}/approve", {"district": "Chilonzor"})
    assert status_of(response) == "approved"

    usta = Usta.objects.get(pk=result["usta_id"])
    me = Api(usta.user).get("/usta/me")
    assert (me["coin_balance"], me["window_coins"], me["level"]["name"]) == (0, 0, "Bronza")
    assert me["spins_available"] == 1
    assert me["next_level"] == {
        "name": "Kumush",
        "min_coins": 1_000_000,
        "remaining": 1_000_000,
    }
    assert me["level_drop"] is None
    assert usta.district == "Chilonzor"


def test_second_application_does_not_replace_first(seeded, operator_api):
    """Begona odam ochiq arizani o'zgartira olmaydi va holatini ham ko'rmaydi."""
    owner, stranger = apply(), apply(first_name="Begona")
    assert Application.objects.get().first_name == "Jasur"
    path = claim(operator_api)
    operator_api.post(f"{path}/reject", {"reason": "wrong_data", "comment": "ichki izoh"})
    answer = Api().get(f"/public/applications/{owner['status_token']}")
    assert answer == {"status": "rejected", "reject_reason": "wrong_data"}
    assert status_of(stranger) == "new"
    assert log_in(status=403) == "application_rejected"


@pytest.mark.django_db(transaction=True)
def test_parallel_applications(seeded):
    def send():
        path = "/api/v1/public/applications"
        return Api().client.post(path, FORM, content_type="application/json")

    assert run_together([send] * 4) == [200] * 4
    assert Application.objects.count() == 1


def test_existing_phone_is_not_revealed(usta, admin_api):
    fresh = apply()
    phone = usta.user.phone
    for again in (apply(), apply(phone=phone)):
        assert again.keys() == fresh.keys()
        assert len(again["status_token"]) == len(fresh["status_token"])
        assert status_of(again) == "new"
    # Kabineti bor usta: ariza Invoice da ko'rinadi, u kod bilan kiraveradi
    assert log_in(phone)["role"] == "usta"
    path = claim(admin_api, phone=phone)
    assert admin_api.get(path)["existing_usta_id"] == str(usta.pk)
    assert admin_api.error("post", f"{path}/approve") == "phone_exists"
    admin_api.post(f"{path}/reject", {"reason": "duplicate"})


def test_corrected_phone_is_not_confirmed(seeded, operator_api):
    apply()
    Application.objects.update(phone_confirmed=True)
    path = claim(operator_api)
    operator_api.post(f"{path}/approve", {"phone": "+998907770077"})
    assert Application.objects.get().phone_confirmed is False
    assert log_in("+998907770077")["role"] == "usta"


def test_spam_is_ignored(seeded):
    assert apply(website="http://spam")["status"] == "new"
    assert not Application.objects.exists()


def test_consent_is_required(seeded):
    body = FORM | {"consent": False}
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


def test_form_without_district(seeded, operator_api):
    form = {key: value for key, value in FORM.items() if key != "district"}
    Api().post("/public/applications", form)
    item = operator_api.get("/staff/applications")["items"][0]
    assert item["district"] == ""
    path = f"/staff/applications/{item['id']}"
    operator_api.post(f"{path}/claim")
    usta = Usta.objects.get(pk=operator_api.post(f"{path}/approve")["usta_id"])
    assert Api(usta.user).get("/usta/me")["district"] == ""


def test_list_ordering_and_region(seeded, operator_api):
    apply(first_name="Olim", region="Samarqand")
    apply(first_name="Anvar", phone="+998901112244")

    def names(query):
        items = operator_api.get(f"/staff/applications?{query}")["items"]
        return [item["first_name"] for item in items]

    assert names("") == ["Olim", "Anvar"]
    assert names("ordering=first_name") == ["Anvar", "Olim"]
    assert names("region=Samarqand") == ["Olim"]
    operator_api.get("/staff/applications?ordering=phone", status=422)


ANSWERS = {
    "age": 34,
    "team_size": 4,
    "monthly_objects": 3,
    "warranty": "Ha",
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


def test_old_answers_stay_visible(seeded, operator_api):
    """Formadan olingan savollarning javobi eski arizalarda ko'rinib turadi."""
    apply()
    old = {"work_areas": "Zangiota", "price_per_m2": 45_000, "warranty": "Ha, 2 yil"}
    Application.objects.update(**old)
    assert old.items() <= detail(operator_api).items()


def test_operator_sets_region_on_approval(seeded, operator_api):
    form = {key: value for key, value in FORM.items() if key not in ("region", "district")}
    Api().post("/public/applications", form)
    path = claim(operator_api)
    assert operator_api.get(path)["region"] == ""
    assert operator_api.error("post", f"{path}/approve") == "region_required"
    assert operator_api.get(path)["status"] == "in_review"
    result = operator_api.post(f"{path}/approve", {"region": "Samarqand"})
    assert Usta.objects.get(pk=result["usta_id"]).region == "Samarqand"


@pytest.mark.parametrize(
    "answer",
    [
        {"age": 15},
        {"team_size": 0},
        {"reference_phones": ["123"]},
        {"reference_phones": ["+998901110011"] * 3},
    ],
)
def test_wrong_work_answers(seeded, answer):
    body = FORM | answer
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


def test_media_does_not_reveal_phone(seeded):
    """Shu raqamda ochiq ariza bo'lsa ham javob bir xil, lekin fayl saqlanmaydi."""
    apply()
    response = apply()
    send_media(response, JPG)
    assert send_media(response, b"matn", 422) == "invalid_media"
    assert not MediaAsset.objects.exists()


def test_closed_application_takes_no_media(seeded):
    response = apply()
    Application.objects.update(status="rejected")
    send_media(response, JPG)
    assert not MediaAsset.objects.exists()
