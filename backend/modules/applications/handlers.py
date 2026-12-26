from modules.crm.models import Usta
from modules.notifications.services import notify, on_event


@on_event("application.approved")
def application_approved(event):
    usta = Usta.objects.select_related("user").get(pk=event.payload["usta_id"])
    text = f"{usta.first_name}, arizangiz qabul qilindi. Kabinetingiz ochildi."
    notify(usta.user, event.type, text, title="Xush kelibsiz")
