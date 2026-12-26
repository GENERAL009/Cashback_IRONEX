from typing import Any

from django.db import transaction

from .errors import AppError
from .models import Setting

# Boshlang'ich qiymatlar: docs/02-biznes-qoidalar.md
DEFAULT_SETTINGS: dict[str, Any] = {
    "level_window_days": 90,
    "level_drop_days": 30,
    "application_claim_minutes": 15,
    "new_usta_days": 30,
    "gift_pickup_reminder_days": 30,
    "pickup_address": "",
    "pickup_hours": "",
    "leaderboard_prizes": [],
    "roulette_enabled": True,
    "promocodes_enabled": True,
    # "Tasdiqlash kodi" degan matnni Beeline o'tkazmagan. {code} o'rniga kod qo'yiladi
    "sms_text": "IRONEX saytiga kirish: {code}",
    "sms_daily_limit": 200,
}
# Bot jarayoni ishga tushganda o'zi yozadi, admin o'zgartirmaydi
BOT_USERNAME = "telegram_bot_username"
# Tungi tekshiruv natijasi, bosh panel uchun. Admin o'zgartirmaydi
WALLET_MISMATCHES = "wallet_mismatches"


def get_setting(key: str) -> Any:
    """Har doim bazadan o'qiydi: pul hisobida kesh ishlatilmaydi (docs 4.5)."""
    value = Setting.objects.filter(key=key).values_list("value", flat=True).first()
    return DEFAULT_SETTINGS[key] if value is None else value


def all_settings() -> dict[str, Any]:
    stored = dict(Setting.objects.filter(key__in=DEFAULT_SETTINGS).values_list("key", "value"))
    return DEFAULT_SETTINGS | stored


@transaction.atomic
def update_settings(changes: dict[str, Any]) -> dict[str, Any]:
    """O'zgargan kalitlarning eski qiymatlarini qaytaradi. Chegaralarni API sxemasi tekshiradi."""
    before = {}
    for key, value in changes.items():
        if key not in DEFAULT_SETTINGS:
            raise AppError("unknown_setting", f"Bunday sozlama yo'q: {key}", 422)
        setting, _ = Setting.objects.select_for_update().get_or_create(
            key=key, defaults={"value": DEFAULT_SETTINGS[key]}
        )
        if setting.value == value:
            continue
        before[key] = setting.value
        setting.value = value
        setting.version += 1
        setting.save()
    return before


def get_bot_username() -> str:
    return Setting.objects.filter(key=BOT_USERNAME).values_list("value", flat=True).first() or ""


def set_bot_username(username: str) -> None:
    Setting.objects.update_or_create(key=BOT_USERNAME, defaults={"value": username})


def get_wallet_mismatches() -> int:
    setting = Setting.objects.filter(key=WALLET_MISMATCHES).first()
    return setting.value if setting else 0


def set_wallet_mismatches(count: int) -> None:
    Setting.objects.update_or_create(key=WALLET_MISMATCHES, defaults={"value": count})
