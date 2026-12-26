from modules.crm.models import Usta
from modules.identity.models import User
from modules.notifications import channels
from modules.notifications.services import notify, notify_operators, on_event

from .models import Application

HOW_TO_LOGIN = "Kabinetga kirish: saytda «Telegram orqali kirish» yoki botda /kirish."


@on_event("application.new")
def application_new(event):
    application = Application.objects.get(pk=event.payload["application_id"])
    notify_operators(f"Yangi ariza: {application.first_name} {application.last_name}.")


@on_event("application.approved")
def application_approved(event):
    usta = Usta.objects.select_related("user").get(pk=event.payload["usta_id"])
    text = f"{usta.first_name}, arizangiz tasdiqlandi. {HOW_TO_LOGIN}"
    notify(usta.user, event.type, text, title="Xush kelibsiz", sms=True)


@on_event("application.rejected")
def application_rejected(event):
    """Hali foydalanuvchi yo'q, shuning uchun to'g'ridan-to'g'ri arizadagi manzilga."""
    application = Application.objects.get(pk=event.payload["application_id"])
    text = "IRONEX arizangiz tasdiqlanmadi. Ma'lumotni to'g'rilab, qayta yuborishingiz mumkin."
    if application.verification == Application.Verification.TELEGRAM_OK:
        try:
            channels.send_telegram(application.telegram_id, text)
            return
        except channels.ChannelUnavailable:
            pass
    channels.send_sms(application.phone, text)


@on_event("application.phone_exists")
def application_phone_exists(event):
    user = User.objects.get(pk=event.payload["user_id"])
    text = f"Raqamingiz IRONEX tizimida bor. {HOW_TO_LOGIN}"
    notify(user, event.type, text, sms=True)
