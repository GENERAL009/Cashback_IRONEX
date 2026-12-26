import uuid
from datetime import datetime, timedelta

import pytest
from django.core.cache import cache
from django.utils import timezone

from modules.core.timeutils import day_start, month_start, next_month, previous_month
from modules.leaderboard import services
from modules.leaderboard.models import LeaderboardSnapshot
from modules.loyalty.models import Wallet
from modules.loyalty.services import post_coins
from modules.notifications.models import OutboxEvent
from tests.conftest import Api, clock


@pytest.fixture
def add_coins(seeded):
    def add(usta, amount, at=None):
        with clock(at or timezone.now()):
            post_coins(
                usta_id=usta.pk, amount=amount, kind="grant", idempotency_key=str(uuid.uuid4())
            )
        cache.clear()

    return add


def test_ranking(usta, usta_api, make_usta, add_coins, admin_api):
    first, second = make_usta("Olim", "Aliyev"), make_usta("Bekzod")
    now = timezone.now()
    add_coins(first, 500, now)
    add_coins(second, 300, now - timedelta(seconds=2))
    add_coins(usta, 300, now - timedelta(seconds=1))
    board = usta_api.get("/usta/leaderboard")
    assert [row["name"] for row in board["top"]] == ["Olim A.", "Bekzod K.", "Jasur K."]
    assert board["me"]["rank"] == 3
    assert board["me"]["to_next"] == 0
    assert "phone" not in str(board)
    assert board["top"][2]["is_me"] is True

    # Promokod va ruletka coini reytingga qo'shilmaydi
    post_coins(usta_id=usta.pk, amount=9_000, kind="promo", idempotency_key="promo")
    cache.clear()
    rows = admin_api.get("/staff/leaderboard")["items"]
    assert (rows[0]["name"], rows[0]["coins"]) == ("Olim Aliyev", 500)
    assert usta_api.get("/usta/leaderboard?period=all")["period"] == "all"
    usta_api.get("/usta/leaderboard?period=2027-13", status=422)


def test_usta_without_coins(usta_api):
    board = usta_api.get("/usta/leaderboard")
    assert (board["top"], board["me"]["rank"]) == ([], None)


def test_blocked_usta_is_hidden(usta, add_coins, admin_api):
    add_coins(usta, 100)
    admin_api.post(f"/staff/ustas/{usta.pk}/block", {"reason": "Soxta zakaz"})
    cache.clear()
    assert admin_api.get("/staff/leaderboard")["items"] == []


def test_closed_month_is_frozen_and_awarded_once(usta, make_usta, add_coins, admin_api):
    last = previous_month(timezone.localdate())
    in_last_month = day_start(last) + timedelta(days=3)
    second = make_usta("Olim")
    add_coins(usta, 900, in_last_month)
    add_coins(second, 400, in_last_month)
    period = f"{last:%Y-%m}"
    path = f"/staff/leaderboard/{period}/award"
    assert admin_api.error("post", path) == "prizes_not_set"
    admin_api.patch("/staff/settings", {"leaderboard_prizes": [300_000, 200_000]})
    assert admin_api.error("post", path) == "period_not_closed"

    assert services.freeze(last) is True
    assert services.freeze(last) is False
    assert not services.freeze(month_start(timezone.localdate()))
    add_coins(second, 9_000, in_last_month)  # kech yozuv yopilgan oyni o'zgartirmaydi
    board = Api(second.user).get(f"/usta/leaderboard?period={period}")
    assert (board["is_closed"], board["me"]["rank"]) == (True, 2)

    assert [row["coins"] for row in admin_api.post(path)] == [300_000, 200_000]
    assert admin_api.error("post", path) == "already_awarded"
    assert Wallet.objects.get(usta=usta).balance == 300_900
    assert LeaderboardSnapshot.objects.count() == 2


def test_overtaken_message(usta, make_usta, add_coins, usta_api):
    today = day_start(timezone.localdate())
    yesterday = today - timedelta(hours=12)
    period_start = day_start(month_start(yesterday.date()))
    if yesterday - timedelta(days=1) < period_start:
        pytest.skip("Oyning birinchi kunlarida oldingi kun boshqa oyga tushadi")
    rival = make_usta("Olim")
    add_coins(usta, 100, today - timedelta(hours=36))
    add_coins(rival, 200, yesterday)
    assert services.publish_overtaken() == 1
    event = OutboxEvent.objects.get(type="leaderboard.overtaken")
    assert event.payload == {"usta_id": str(usta.pk), "rank": 2}
    usta_api.patch("/usta/me", {"competition_messages": False})
    assert services.publish_overtaken() == 0


def test_redis_failure_does_not_break_ranking(usta, usta_api, add_coins, monkeypatch):
    add_coins(usta, 100)

    class BrokenCache:
        def get(self, *args):
            raise ConnectionError

        set = get

    monkeypatch.setattr(services, "cache", BrokenCache())
    assert usta_api.get("/usta/leaderboard")["me"]["rank"] == 1


def test_month_borders_are_in_tashkent_time():
    start = day_start(datetime(2027, 1, 1).date())
    assert start.astimezone(tz=None) == start
    assert start.utcoffset() == timedelta(hours=5)
    assert next_month(datetime(2026, 12, 1).date()) == datetime(2027, 1, 1).date()
    assert previous_month(datetime(2027, 1, 31).date()) == datetime(2026, 12, 1).date()


def test_search_and_pages(usta, usta_api, make_usta, add_coins):
    add_coins(make_usta("Olim", "Aliyev", region="Samarqand"), 900)
    add_coins(make_usta("Bekzod", "Olimov"), 700)
    add_coins(usta, 300)
    board = usta_api.get("/usta/leaderboard")
    assert (board["count"], board["me"]["to_next"]) == (3, 400)
    board = usta_api.get("/usta/leaderboard?search=samarqand")
    assert [(row["rank"], row["name"]) for row in board["top"]] == [(1, "Olim A.")]
    # Boshqa ustaning to'liq familiyasini qidiruv bilan aniqlab bo'lmaydi
    assert usta_api.get("/usta/leaderboard?search=olimov")["count"] == 0
    board = usta_api.get("/usta/leaderboard?limit=1&offset=1")
    assert [row["rank"] for row in board["top"]] == [2]
    assert (board["count"], board["participants"], board["me"]["rank"]) == (3, 3, 3)
    usta_api.get("/usta/leaderboard?limit=51", status=422)


def test_awarded_flag(usta, add_coins, admin_api):
    period = previous_month(timezone.localdate())
    add_coins(usta, 100, day_start(period) + timedelta(days=3))
    services.freeze(period)
    admin_api.patch("/staff/settings", {"leaderboard_prizes": [500]})
    path = f"/staff/leaderboard?period={period:%Y-%m}"
    assert admin_api.get(path)["is_awarded"] is False
    admin_api.post(f"/staff/leaderboard/{period:%Y-%m}/award")
    assert admin_api.get(path)["is_awarded"] is True
    assert admin_api.get("/staff/leaderboard")["is_awarded"] is False
