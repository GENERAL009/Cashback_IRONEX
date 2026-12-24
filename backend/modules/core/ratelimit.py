from django.core.cache import cache

from .errors import AppError


def hit(key: str, limit: int, seconds: int) -> None:
    """Urinishni sanaydi. `seconds` ichida `limit` dan oshsa, 429."""
    cache_key = f"limit:{key}"
    cache.add(cache_key, 0, seconds)
    try:
        count = cache.incr(cache_key)
    except ValueError:  # ikki amal orasida muddati tugadi
        cache.set(cache_key, 1, seconds)
        count = 1
    if count > limit:
        raise AppError(
            "too_many_requests", "Juda ko'p urinish. Birozdan keyin qayta urinib ko'ring", 429
        )


def reset(key: str) -> None:
    cache.delete(f"limit:{key}")
