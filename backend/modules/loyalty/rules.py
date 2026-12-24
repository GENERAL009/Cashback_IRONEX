"""Sof hisob-kitob: baza ham, Django ham yo'q. Qoidalar: docs/02-biznes-qoidalar.md."""

SOM_PER_BALL = 10_000


def coins_for(amount: int, rate_bps: int) -> int:
    """Bitta zakaz qatori uchun coin, pastga yaxlitlanadi."""
    return amount * rate_bps // 10_000


def ball_for(eligible_amount: int) -> int:
    return eligible_amount // SOM_PER_BALL


def effective_rate(rate_bps: int, promo_bps: int, max_rate_bps: int) -> int:
    return min(rate_bps + promo_bps, max_rate_bps)
