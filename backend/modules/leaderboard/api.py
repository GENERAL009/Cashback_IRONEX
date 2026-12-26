from typing import Annotated

from ninja import Router, Schema
from pydantic import Field

from modules.core.timeutils import parse_period
from modules.identity.permissions import admin_only, staff_only, usta_only

from . import services

usta_router = Router(auth=usta_only)
staff_router = Router(auth=staff_only)


class RowOut(Schema):
    rank: int
    previous_rank: int | None = Field(description="Bugungi kun boshidagi o'rin")
    name: str
    region: str
    level: str
    level_color: str
    coins: int = Field(description="Shu davrda korxonadan olgani")
    is_me: bool


class MyRankOut(Schema):
    rank: int | None
    previous_rank: int | None
    coins: int
    to_next: int | None = Field(
        description="Oldingi o'rindan farq. Hali coin olmagan bo'lsa: oxirgi o'rindagi coin"
    )


class LeaderboardOut(Schema):
    period: str
    is_closed: bool
    participants: int
    count: int = Field(description="Qidiruvga mos kelganlar soni, `top` ni sahifalash uchun")
    prizes: list[int]
    top: list[RowOut]
    me: MyRankOut


class AwardOut(Schema):
    rank: int
    name: str
    coins: int


def _period(value: str | None):
    return None if value == "all" else parse_period(value)


@usta_router.get("/leaderboard", response=LeaderboardOut)
def leaderboard(
    request,
    period: str | None = None,
    search: str = "",
    limit: Annotated[int, Field(ge=1, le=50)] = services.TOP_SIZE,
    offset: Annotated[int, Field(ge=0)] = 0,
):
    """Birinchi 20 talik va o'z o'rni. `period`: 2027-01, `all` yoki bo'sh (joriy oy).

    `search` (ism, viloyat), `limit` va `offset` faqat `top` ga ta'sir qiladi.
    """
    usta = request.auth.usta
    return services.for_usta(usta, _period(period), search=search, limit=limit, offset=offset)


@staff_router.post("/leaderboard/{period}/award", auth=admin_only, response=list[AwardOut])
def award(request, period: str):
    """Yopilgan oyning birinchi o'rinlariga `leaderboard_prizes` sozlamasidagi coinlar."""
    return services.award(actor=request.auth, period=parse_period(period))
