import logging

from django.core.cache import cache
from redis.exceptions import RedisError

from .errors import AppError

logger = logging.getLogger(__name__)


def hit(key: str, limit: int, seconds: int, *, strict: bool = True) -> None:
    """Urinishni sanaydi. `seconds` ichida `limit` dan oshsa, 429.

    Redis ishlamasa, parol va kodlar himoyasiz qolmasin: `strict` bo'lsa so'rov 503 bilan
    to'xtaydi. Ariza va mijoz yozdirish kabi joylarda `strict=False`: mijoz yo'qolgandan ko'ra
    sanamay o'tkazgan yaxshi.
    """
    try:
        count = _count(f"limit:{key}", seconds)
    except RedisError:
        if strict:
            raise
        logger.warning("Redis ishlamayapti, urinish sanalmadi")
        return
    if count > limit:
        raise AppError(
            "too_many_requests", "Juda ko'p urinish. Birozdan keyin qayta urinib ko'ring", 429
        )


def _count(cache_key: str, seconds: int) -> int:
    cache.add(cache_key, 0, seconds)
    try:
        return cache.incr(cache_key)
    except ValueError:  # ikki amal orasida muddati tugadi
        cache.set(cache_key, 1, seconds)
        return 1


def reset(key: str) -> None:
    cache.delete(f"limit:{key}")
