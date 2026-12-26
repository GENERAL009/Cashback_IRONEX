"""Coin va bosqich xabarlari. Worker ishga tushganda apps.py orqali ulanadi."""

from modules.notifications.services import notify, on_event

from .models import CoinGrant, Level, Wallet


def _usta_user(event):
    return Wallet.objects.select_related("usta__user").get(usta=event.payload["usta_id"]).usta.user


@on_event("coins.granted")
def coins_granted(event):
    grant = CoinGrant.objects.select_related("usta__user").get(pk=event.payload["grant_id"])
    amount = f"{abs(grant.amount):,}".replace(",", " ")
    if grant.amount > 0:
        title, text = "Coin berildi", f"Sizga {amount} coin berildi."
    else:
        title, text = "Hisob tuzatildi", f"Hisobingizdan {amount} coin ayirildi."
    notify(grant.usta.user, event.type, f"{text} Sabab: {grant.reason}", title=title)


@on_event("level.reached")
def level_reached(event):
    level = Level.objects.get(pk=event.payload["level_id"])
    text = f"Tabriklaymiz! Endi bosqichingiz: {level.name}."
    notify(_usta_user(event), event.type, text, title="Yangi bosqich")


@on_event("level.lost")
def level_lost(event):
    level = Level.objects.get(pk=event.payload["level_id"])
    text = f"Oxirgi vaqtda olgan coiningiz kamaydi. Endi bosqichingiz: {level.name}."
    notify(_usta_user(event), event.type, text, title="Bosqich tushdi")
