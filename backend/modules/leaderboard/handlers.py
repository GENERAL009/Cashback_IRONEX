from modules.notifications.services import notify, notify_operators, on_event

from .services import Usta


def _user(event):
    return Usta.objects.select_related("user").get(pk=event.payload["usta_id"]).user


@on_event("leaderboard.closed")
def closed(event):
    notify_operators(f"{event.payload['period']} reytingi yopildi. Mukofotlarni tasdiqlang.")


@on_event("leaderboard.awarded")
def awarded(event):
    data = event.payload
    text = f"Tabriklaymiz! {data['period']} reytingida {data['rank']}-o'rin: {data['coins']} coin."
    notify(_user(event), event.type, text, title="Reyting mukofoti")


@on_event("leaderboard.overtaken")
def overtaken(event):
    text = f"Sizni quvib o'tishdi. Reytingdagi o'rningiz: {event.payload['rank']}."
    notify(_user(event), event.type, text, title="Sizni quvib o'tishdi")


@on_event("leaderboard.progress")
def progress(event):
    text = f"Reytingda 3-o'ringacha {event.payload['left']} ball qoldi."
    notify(_user(event), event.type, text, title="Birinchi uchlikka yaqinsiz")
