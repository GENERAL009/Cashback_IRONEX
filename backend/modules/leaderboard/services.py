import logging
from datetime import date, datetime, timedelta

from django.core.cache import cache
from django.db import transaction
from django.db.models import Max, Sum
from django.utils import timezone

from modules.audit.services import record
from modules.core.errors import AppError
from modules.core.services import get_setting
from modules.core.timeutils import day_start, month_start, next_month, previous_month
from modules.identity.models import User
from modules.loyalty import services as loyalty
from modules.loyalty.models import CoinEntry
from modules.notifications.services import publish

from .models import LeaderboardSnapshot

logger = logging.getLogger(__name__)
CACHE_SECONDS = 60
TOP_SIZE = 20
Usta = LeaderboardSnapshot._meta.get_field("usta").related_model


def _ranked(period: date | None, until: datetime | None = None) -> list[dict]:
    """Korxona bergan coin bo'yicha. Teng bo'lsa, shunga oldin yetgan usta yuqorida (docs 2.11)."""
    since = day_start(period) if period else None
    if period:
        month_end = day_start(next_month(period))
        until = min(until, month_end) if until else month_end
    entries = loyalty.granted_entries(since, until).filter(usta__user__status=User.Status.ACTIVE)
    rows = (
        entries.values("usta_id")
        .annotate(coins=Sum("amount"), reached_at=Max("created_at"))
        .filter(coins__gt=0)
        .order_by("-coins", "reached_at", "usta_id")
    )
    return [
        {"usta_id": row["usta_id"], "coins": row["coins"], "rank": rank}
        for rank, row in enumerate(rows, start=1)
    ]


def is_closed(period: date | None) -> bool:
    return period is not None and LeaderboardSnapshot.objects.filter(period=period).exists()


def compute(period: date | None) -> list[dict]:
    """`period` bo'sh: butun davr. Yopilgan oy muzlatilgan natijadan o'qiladi."""
    if is_closed(period):
        rows = [
            {"usta_id": s.usta_id, "coins": s.coins, "rank": s.rank, "previous_rank": None}
            for s in LeaderboardSnapshot.objects.filter(period=period)
        ]
    else:
        # Oldingi o'rin: bugungi kun boshidagi holat
        today = day_start(timezone.localdate())
        before = {row["usta_id"]: row["rank"] for row in _ranked(period, until=today)}
        rows = [row | {"previous_rank": before.get(row["usta_id"])} for row in _ranked(period)]
    ustas = Usta.objects.select_related("level").in_bulk([row["usta_id"] for row in rows])
    for row in rows:
        usta = ustas[row["usta_id"]]
        row["full_name"] = str(usta)
        # Boshqa ustalarga familiyaning faqat bosh harfi ko'rinadi
        row["name"] = f"{usta.first_name} {usta.last_name[:1]}."
        row["region"] = usta.region
        row["level"] = usta.level.name
        row["level_color"] = usta.level.color
    return rows


def ranking(period: date | None) -> list[dict]:
    """Redis kesh, 60 soniya. Redis ishlamasa, to'g'ridan-to'g'ri bazadan (docs 3.11)."""
    key = f"leaderboard:{period or 'all'}"
    try:
        cached = cache.get(key)
    except Exception:
        logger.warning("Reyting keshi ishlamayapti, bazadan o'qildi")
        return compute(period)
    if cached is None:
        cached = compute(period)
        try:
            cache.set(key, cached, CACHE_SECONDS)
        except Exception:
            logger.warning("Reyting keshga yozilmadi")
    return cached


def for_usta(
    usta, period: date | None, *, search: str = "", limit: int = TOP_SIZE, offset: int = 0
) -> dict:
    """`search`, `limit` va `offset` faqat `top` ga ta'sir qiladi."""
    rows = ranking(period)
    index = next((i for i, row in enumerate(rows) if row["usta_id"] == usta.pk), None)
    if index is None:
        # Hali coin olmagan: ro'yxatga kirish uchun oxirgi o'rindan o'tish kerak
        me = {"rank": None, "previous_rank": None, "coins": 0, "to_next": None}
        if rows:
            me["to_next"] = rows[-1]["coins"]
    else:
        row = rows[index]
        ahead = rows[index - 1]["coins"] - row["coins"] if index else None
        me = {
            "rank": row["rank"],
            "previous_rank": row["previous_rank"],
            "coins": row["coins"],
            "to_next": ahead,
        }
    # Boshqalarga ko'rinadigan qisqa ism bo'yicha: familiyani qidiruv bilan topib bo'lmasin
    query = search.strip().casefold()
    found = [r for r in rows if query in f"{r['name']} {r['region']}".casefold()]
    page = found[offset : offset + limit]
    return {
        "period": f"{period:%Y-%m}" if period else "all",
        "is_closed": is_closed(period),
        "participants": len(rows),
        "count": len(found),
        "prizes": get_setting("leaderboard_prizes") if period else [],
        "top": [row | {"is_me": row["usta_id"] == usta.pk} for row in page],
        "me": me,
    }


@transaction.atomic
def freeze(period: date) -> bool:
    """Tugagan oyni muzlatadi. Qayta chaqirilsa, hech narsa o'zgarmaydi."""
    if period >= month_start(timezone.localdate()) or is_closed(period):
        return False
    rows = _ranked(period)
    LeaderboardSnapshot.objects.bulk_create(
        LeaderboardSnapshot(
            period=period, usta_id=row["usta_id"], rank=row["rank"], coins=row["coins"]
        )
        for row in rows
    )
    return bool(rows)


def _award_key(period: date, rank: int) -> str:
    return f"leaderboard:{period:%Y-%m}:{rank}"


def is_awarded(period: date | None) -> bool:
    if period is None:
        return False
    return CoinEntry.objects.filter(idempotency_key=_award_key(period, 1)).exists()


def awards_to_confirm() -> int:
    """Oxirgi yopilgan oy mukofoti berilmagan bo'lsa, 1. Mukofot sozlanmagan bo'lsa, 0."""
    period = last_closed_period()
    return int(
        bool(get_setting("leaderboard_prizes")) and is_closed(period) and not is_awarded(period)
    )


@transaction.atomic
def award(*, actor, period: date) -> list[dict]:
    """Yopilgan oy mukofotlari. Kalit o'rin bo'yicha: bir oyga ikki marta berilmaydi."""
    prizes = get_setting("leaderboard_prizes")
    if not prizes:
        raise AppError("prizes_not_set", "Avval sozlamalarda mukofotlarni kiriting")
    winners = list(
        LeaderboardSnapshot.objects.filter(period=period, rank__lte=len(prizes)).select_related(
            "usta"
        )
    )
    if not winners:
        raise AppError("period_not_closed", "Bu oy hali yopilmagan yoki natija yo'q")
    keys = [_award_key(period, winner.rank) for winner in winners]
    for winner in winners:
        loyalty.lock_wallet(winner.usta_id)
    if CoinEntry.objects.filter(idempotency_key__in=keys).exists():
        raise AppError("already_awarded", "Bu oy mukofotlari berilgan")
    result = []
    for winner, key in zip(winners, keys, strict=True):
        coins = prizes[winner.rank - 1]
        entry = loyalty.post_coins(
            usta_id=winner.usta_id,
            amount=coins,
            kind=CoinEntry.Kind.LEADERBOARD,
            idempotency_key=key,
            ref_type="leaderboard_snapshot",
            ref_id=winner.pk,
            comment=f"{period:%Y-%m} reytingi, {winner.rank}-o'rin",
            created_by=actor,
        )
        after = {"rank": winner.rank, "coins": coins}
        record(actor=actor, action="leaderboard.awarded", obj=entry, after=after)
        publish(
            "leaderboard.awarded",
            usta_id=str(winner.usta_id),
            rank=winner.rank,
            coins=coins,
            period=f"{period:%Y-%m}",
        )
        result.append({"rank": winner.rank, "name": str(winner.usta), "coins": coins})
    return sorted(result, key=lambda row: row["rank"])


def last_closed_period() -> date:
    return previous_month(timezone.localdate())


def _opted_in(usta_ids) -> set:
    return set(
        Usta.objects.filter(pk__in=usta_ids, competition_messages=True).values_list("pk", flat=True)
    )


def publish_overtaken() -> int:
    """Kecha davomida orqaga tushganlarga, kuniga ko'pi bilan 1 ta xabar."""
    today = day_start(timezone.localdate())
    period = month_start(timezone.localdate() - timedelta(days=1))
    before = {r["usta_id"]: r["rank"] for r in _ranked(period, until=today - timedelta(days=1))}
    dropped = {
        row["usta_id"]: row["rank"]
        for row in _ranked(period, until=today)
        if row["rank"] > before.get(row["usta_id"], row["rank"])
    }
    recipients = _opted_in(dropped)
    for usta_id in recipients:
        publish("leaderboard.overtaken", usta_id=str(usta_id), rank=dropped[usta_id])
    return len(recipients)


def publish_weekly_progress() -> int:
    """Haftada 1 marta: "3-o'ringacha 400 000 coin qoldi". 4-20 o'rindagilarga."""
    rows = _ranked(month_start(timezone.localdate()))
    if len(rows) < 4:
        return 0
    chasing = {row["usta_id"]: rows[2]["coins"] - row["coins"] for row in rows[3:TOP_SIZE]}
    chasing = {usta_id: left for usta_id, left in chasing.items() if left}
    recipients = _opted_in(chasing)
    for usta_id in recipients:
        publish("leaderboard.progress", usta_id=str(usta_id), left=chasing[usta_id])
    return len(recipients)
