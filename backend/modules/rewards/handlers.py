from modules.core.services import get_setting
from modules.notifications.services import notify, on_event

from .models import GiftClaim


def _claim(event) -> GiftClaim:
    return GiftClaim.objects.select_related("usta__user", "gift", "substitute").get(
        pk=event.payload["claim_id"]
    )


@on_event("gift.approved")
def gift_approved(event):
    claim = _claim(event)
    text = f"{claim.actual_gift.name} so'rovingiz tasdiqlandi. Tayyor bo'lganda xabar beramiz."
    notify(claim.usta.user, event.type, text, title="So'rovingiz tasdiqlandi")


@on_event("gift.ready")
def gift_ready(event):
    claim = _claim(event)
    if claim.status != GiftClaim.Status.READY:  # xabar ketguncha holat o'zgargan
        return
    text = f"{claim.actual_gift.name} tayyor. Olish kodi Sovg'alar bo'limida."
    if address := get_setting("pickup_address"):
        text += f" Manzil: {address}."
    if hours := get_setting("pickup_hours"):
        text += f" Ish vaqti: {hours}."
    notify(claim.usta.user, event.type, text, title="Sovg'angiz tayyor")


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
