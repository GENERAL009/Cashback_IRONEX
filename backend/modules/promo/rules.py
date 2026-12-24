"""Ruletka hisob-kitobi: bazasiz."""

import secrets
from collections.abc import Sequence

FULL_WEIGHT = 10_000


def pick(weights: Sequence[int]) -> int:
    """Og'irlik bo'yicha tasodifiy indeks."""
    point = secrets.randbelow(sum(weights))
    for index, weight in enumerate(weights):
        if point < weight:
            return index
        point -= weight
    raise AssertionError("yetib bo'lmaydigan joy")


def expected_cost(segments: Sequence[tuple[str, int, int]]) -> int:
    """1 ta spinning o'rtacha narxi, so'mda. Qator: (sovrin turi, qiymat, og'irlik).

    "Yana spin" tushsa g'ildirak qayta aylanadi: narx shu ehtimolga mos oshadi (docs 2.10).
    """
    cost = sum(value * weight for kind, value, weight in segments if kind != "spin")
    extra_spins = sum(value * weight for kind, value, weight in segments if kind == "spin")
    return round(cost / (FULL_WEIGHT - extra_spins))
