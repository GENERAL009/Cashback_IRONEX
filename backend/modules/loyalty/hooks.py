"""Yuqori qatlam modullari shu yerda ro'yxatdan o'tadi (docs 4.3, 3-qoida).

loyalty rewards va promo ni import qilmaydi, lekin ularni o'z tranzaksiyasi ichida chaqiradi.
"""

from typing import Protocol
from uuid import UUID


class LevelGifts(Protocol):
    def unlock(self, usta_id: UUID, level_ids: list[UUID]) -> None: ...
    def revoke(self, usta_id: UUID, level_ids: list[UUID]) -> None: ...


class RateBoosts(Protocol):
    def current(self, usta_id: UUID) -> tuple[int, UUID | None]:
        """Faol foiz oshirgich (bazis punkt) va uning yozuvi."""

    def apply(self, redemption_id: UUID, accrual_id: UUID) -> None: ...


level_gifts: LevelGifts | None = None
rate_boosts: RateBoosts | None = None


def register_level_gifts(handler: LevelGifts) -> None:
    global level_gifts
    level_gifts = handler


def register_rate_boosts(handler: RateBoosts) -> None:
    global rate_boosts
    rate_boosts = handler
