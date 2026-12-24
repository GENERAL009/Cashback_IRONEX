from modules.notifications.services import notify, notify_operators, on_event

from .models import Lead, SalesOrder


@on_event("lead.created")
def lead_created(event):
    lead = Lead.objects.select_related("usta", "client").get(pk=event.payload["lead_id"])
    origin = f"Usta: {lead.usta}" if lead.usta else "Saytdan, ustasiz"
    notify_operators(f"Yangi mijoz: {lead.client.full_name}. {origin}. {lead.note}".strip())


@on_event("order.created")
def order_created(event):
    order = SalesOrder.objects.select_related("usta__user", "client").get(
        pk=event.payload["order_id"]
    )
    if order.usta:
        text = f"Mijozingiz {order.client.full_name} zakaz berdi. Zakaz raqami: {order.number}."
        notify(order.usta.user, event.type, text, title="Mijozingiz zakaz berdi")
