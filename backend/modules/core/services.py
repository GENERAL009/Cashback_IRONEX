from typing import Any

from .models import Setting

# Boshlang'ich qiymatlar: docs/02-biznes-qoidalar.md
DEFAULT_SETTINGS: dict[str, Any] = {
    "max_rate_bps": 1000,
    "cashback_hold_days": 7,
    "client_attribution_days": 180,
    "operator_approval_limit": 1_000_000,
    "telegram_confirm_minutes": 30,
}


def get_setting(key: str) -> Any:
    """Har doim bazadan o'qiydi: pul hisobida kesh ishlatilmaydi (docs 4.5)."""
    value = Setting.objects.filter(key=key).values_list("value", flat=True).first()
    return DEFAULT_SETTINGS[key] if value is None else value
