"""Cashback va bosqich xabarlari. Worker ishga tushganda apps.py orqali ulanadi."""

from django.utils.timezone import localtime

from modules.notifications.services import notify, notify_operators, on_event

from .models import CashbackAccrual, Level, Wallet


def money(amount: int) -> str:
    return f"{amount:,}".replace(",", " ")


def _accrual(event) -> CashbackAccrual:
    return CashbackAccrual.objects.select_related("usta__user", "order").get(
        pk=event.payload["accrual_id"]
    )


def _usta_user(event):
    return Wallet.objects.select_related("usta__user").get(usta=event.payload["usta_id"]).usta.user


@on_event("cashback.pending")
def cashback_pending(event):
    accrual = _accrual(event)
    text = (
        f"{accrual.order.number} zakazi bajarildi. {money(accrual.coin_amount)} coin "
        f"{localtime(accrual.release_at):%d.%m.%Y} da hamyoningizga tushadi."
    )
    notify(accrual.usta.user, event.type, text, title="Cashback kutilmoqda")


@on_event("cashback.available")
def cashback_available(event):
    accrual = _accrual(event)
    text = (
        f"Hamyoningizga {money(accrual.coin_amount)} coin tushdi, "
        f"{money(accrual.ball_amount)} ball qo'shildi."
    )
    notify(accrual.usta.user, event.type, text, title="Cashback ochildi")


@on_event("cashback.cancelled")
def cashback_cancelled(event):
    accrual = _accrual(event)
    text = f"{accrual.order.number} zakazi cashbacki bekor qilindi: {accrual.cancel_reason}"
    notify(accrual.usta.user, event.type, text, title="Cashback bekor qilindi")


@on_event("cashback.reversed")
def cashback_reversed(event):
    accrual = _accrual(event)
    text = (
        f"{accrual.order.number} zakazi bo'yicha tovar qaytarildi, "
        f"{money(event.payload['coins'])} coin ayirildi. Sabab: {event.payload['reason']}"
    )
    notify(accrual.usta.user, event.type, text, title="Tovar qaytarildi")


@on_event("level.reached")
def level_reached(event):
    level = Level.objects.get(pk=event.payload["level_id"])
    text = f"Tabriklaymiz! Siz {level.name} bosqichiga yetdingiz. Sovg'alar bo'limini oching."
    notify(_usta_user(event), event.type, text, title="Yangi bosqich")


@on_event("level.lost")
def level_lost(event):
    level = Level.objects.get(pk=event.payload["level_id"])
    text = f"Tovar qaytarilgani uchun ball kamaydi. Joriy bosqichingiz: {level.name}."
    notify(_usta_user(event), event.type, text, title="Bosqich o'zgardi")


@on_event("wallet.mismatch")
def wallet_mismatch(event):
    notify_operators(f"Diqqat: {event.payload['count']} ta hamyon balansi yozuvlarga mos emas.")
