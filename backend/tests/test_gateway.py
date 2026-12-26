"""OTP Sender ilovasi bilan kelishilgan format (docs 6.7). Uni o'zgartirib bo'lmaydi."""

import http.client
import json
import re
import threading
import time
from datetime import timedelta

import pytest
from django.utils import timezone

from modules.notifications import sms
from modules.notifications.models import SmsMessage

KEY = "sinov-kaliti-" + "x" * 32
PHONE = "+998901112233"


@pytest.fixture(autouse=True)
def gateway(settings, db, monkeypatch):
    settings.GATEWAY_KEY = KEY
    monkeypatch.setattr(sms, "POLL_SECONDS", 0)


def enqueue(seconds=180, text="IRONEX saytiga kirish: AK482"):
    expires_at = timezone.now() + timedelta(seconds=seconds)
    return sms.enqueue(phone=PHONE, text=text, expires_at=expires_at)


def auth(key=KEY):
    return {"Authorization": f"Bearer {key}"}


def poll(client):
    response = client.get("/gateway/jobs", headers=auth())
    assert response.status_code == 200
    return response.json()["jobs"]


def report(client, pk, status, error=None, expected=200):
    response = client.post(
        f"/gateway/jobs/{pk}/status",
        {"status": status, "error": error},
        content_type="application/json",
        headers=auth(),
    )
    assert response.status_code == expected
    return response.json()


def test_key_is_required(client, settings):
    for headers in ({}, auth("xato"), auth("")):
        response = client.get("/gateway/jobs", headers=headers)
        assert (response.status_code, response.json()["error"]) == (401, "unauthorized")
    settings.GATEWAY_KEY = ""  # kalit sozlanmagan: hech kim kirolmaydi
    assert client.get("/gateway/jobs", headers=auth("")).status_code == 401
    assert not sms.is_online()


def test_job_is_given_once(client):
    message = enqueue()
    enqueue(seconds=0)  # muddati o'tgan
    [job] = poll(client)
    expires_at = job.pop("expires_at")
    assert re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z", expires_at)
    assert job.pop("expires_in") in (178, 179)
    assert job == {"id": str(message.pk), "phone": PHONE, "text": "IRONEX saytiga kirish: AK482"}
    message.refresh_from_db()
    assert (message.status, message.body) == ("processing", "")
    assert poll(client) == []
    assert client.get("/api/v1/health").json()["gateway_online"] is True


def test_status_never_goes_back(client):
    pk = enqueue().pk
    poll(client)
    for status, saved in (
        ("sent", "sent"),
        ("sent", "sent"),
        ("delivered", "delivered"),
        ("sent", "delivered"),
        ("failed", "delivered"),
    ):
        assert report(client, pk, status) == {"ok": True}
        assert SmsMessage.objects.get().status == saved


def test_failed_sms(client):
    pk = enqueue().pk
    poll(client)
    report(client, pk, "failed", "124 " + "x" * 300)
    message = SmsMessage.objects.get()
    assert (message.status, message.error[:4], len(message.error)) == ("failed", "124 ", 255)


def test_wrong_status(client):
    pk = enqueue().pk
    unknown = "0190a5b4-0000-7000-8000-000000000000"
    assert report(client, unknown, "sent", expected=404)["error"] == "not_found"
    assert report(client, pk, "queued", expected=400)["error"] == "invalid_request"


# --- Haqiqiy server va ulanish bilan -------------------------------------------------------


@pytest.fixture
def server(live_server, monkeypatch):
    monkeypatch.setattr(sms, "POLL_SECONDS", 25)
    return live_server.thread


def open_poll(server):
    connection = http.client.HTTPConnection(server.host, server.port, timeout=30)
    connection.request("GET", "/gateway/jobs", headers=auth())
    return connection


def read_jobs(connection):
    return json.loads(connection.getresponse().read())["jobs"]


@pytest.mark.django_db(transaction=True)
def test_waiting_phone_gets_job_at_once(server):
    connection = open_poll(server)
    time.sleep(1.5)
    message, started = enqueue(), time.monotonic()
    assert [job["id"] for job in read_jobs(connection)] == [str(message.pk)]
    assert time.monotonic() - started < 3


@pytest.mark.django_db(transaction=True)
def test_disconnected_phone_loses_nothing(server):
    connection = open_poll(server)
    time.sleep(1.5)
    connection.close()
    time.sleep(0.2)
    message = enqueue()
    time.sleep(2.5)
    message.refresh_from_db()
    assert message.status == "queued"
    assert [job["id"] for job in read_jobs(open_poll(server))] == [str(message.pk)]


@pytest.mark.django_db(transaction=True)
def test_new_poll_replaces_stuck_one(server):
    """Telefon internetni almashtirdi: eski ulanish yopilmagan, lekin javobi yetib bormaydi."""
    stuck = open_poll(server)
    time.sleep(0.5)
    fresh = open_poll(server)
    time.sleep(1.5)
    assert read_jobs(stuck) == []
    message = enqueue()
    assert [job["id"] for job in read_jobs(fresh)] == [str(message.pk)]


@pytest.mark.django_db(transaction=True)
def test_two_phones_do_not_share_job():
    enqueue()
    results = []

    def take():
        from django.db import connection

        results.append(len(sms._take()))
        connection.close()

    threads = [threading.Thread(target=take) for _ in range(5)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    assert sorted(results) == [0, 0, 0, 0, 1]
