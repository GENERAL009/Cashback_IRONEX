from modules.core.services import get_setting
from modules.loyalty.hooks import register_level_gifts
from modules.notifications.services import notify, notify_operators, on_event

from .models import GiftClaim
from .services import level_gift_unlocker, pickup_code

register_level_gifts(level_gift_unlocker)


def _claim(event) -> GiftClaim:
    return GiftClaim.objects.select_related("usta__user", "gift", "substitute").get(
        pk=event.payload["claim_id"]
    )


@on_event("gift.requested")
def gift_requested(event):
    claim = _claim(event)
    notify_operators(f"Sovg'a so'rovi: {claim.gift.name}. Usta: {claim.usta}.")


@on_event("gift.approved")
def gift_approved(event):
    claim = _claim(event)
    text = f"{claim.actual_gift.name} so'rovingiz tasdiqlandi. Tayyor bo'lganda xabar beramiz."
    notify(claim.usta.user, event.type, text, title="So'rovingiz tasdiqlandi")


@on_event("gift.ready")
def gift_ready(event):
    claim = _claim(event)
    code = pickup_code(claim)
    if code is None:  # xabar ketguncha holat o'zgargan
        return
    where = ""
    if address := get_setting("pickup_address"):
        where += f" Manzil: {address}."
    if hours := get_setting("pickup_hours"):
        where += f" Ish vaqti: {hours}."
    name = claim.actual_gift.name
    notify(
        claim.usta.user,
        event.type,
        f"{name} tayyor. Olish kodi: {code}.{where}",
        title="Sovg'angiz tayyor",
        app_text=f"{name} tayyor. Olish kodi Sovg'alar bo'limida.{where}",
        sms=True,
    )


@on_event("gift.delivered")
def gift_delivered(event):
    claim = _claim(event)
    text = f"{claim.actual_gift.name} topshirildi. Muborak bo'lsin!"
    notify(claim.usta.user, event.type, text, title="Sovg'a topshirildi")


@on_event("gift.rejected")
@on_event("gift.cancelled")
def gift_returned(event):
    claim = _claim(event)
    text = f"{event.payload['gift']} so'rovi bekor qilindi: {event.payload['reason']}."
    if claim.source == GiftClaim.Source.SHOP:
        text += " Coin hamyoningizga qaytdi."
    else:
        text += " Sovg'ani qayta so'rashingiz mumkin."
    notify(claim.usta.user, event.type, text, title="So'rov bekor qilindi")


@on_event("gift.overdue")
def gift_overdue(event):
    notify_operators(f"{event.payload['count']} ta tayyor sovg'a uzoq vaqt olib ketilmadi.")
