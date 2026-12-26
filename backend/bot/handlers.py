"""Bot biznes qoidasini takrorlamaydi: API ishlatadigan servislarni chaqiradi (docs 3.2, 3.4)."""

import logging

from aiogram import F, Router
from aiogram.exceptions import TelegramBadRequest
from aiogram.filters import Command, CommandObject, CommandStart
from aiogram.types import (
    ErrorEvent,
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    KeyboardButton,
    LinkPreviewOptions,
    Message,
    ReplyKeyboardMarkup,
    ReplyKeyboardRemove,
)
from asgiref.sync import sync_to_async
from django.conf import settings

from modules.applications.services import ContactResult, confirm_contact, open_token
from modules.identity.models import User
from modules.identity.services import (
    LOGIN_COMMAND,
    create_login_link,
    link_by_token,
    mark_bot_active,
    usta_by_contact,
    usta_by_telegram,
)

logger = logging.getLogger("bot")
router = Router()
# Kontakt so'rash tugmasi faqat shaxsiy chatda ishlaydi
router.message.filter(F.chat.type == "private")

SEND_CONTACT = ReplyKeyboardMarkup(
    keyboard=[[KeyboardButton(text="📱 Raqamni yuborish", request_contact=True)]],
    resize_keyboard=True,
    one_time_keyboard=True,
)
REPLIES = {
    ContactResult.CONFIRMED: "Arizangiz qabul qilindi. Natijani shu yerda yozamiz.",
    ContactResult.MISMATCH: "Raqam arizadagidan boshqa. Operator siz bilan bog'lanadi.",
    ContactResult.TELEGRAM_TAKEN: "Bu Telegram boshqa ustaga ulangan. Operator bog'lanadi.",
    ContactResult.UNKNOWN: (
        "Bu raqam ustalar ro'yxatida yo'q. Usta bo'lib qo'shilish uchun saytda ariza qoldiring: "
        f"{settings.SITE_URL}/ariza"
    ),
}


@router.message(CommandStart(magic=F.args.is_(None) | (F.args == LOGIN_COMMAND)))
@router.message(Command(LOGIN_COMMAND))
async def login(message: Message) -> None:
    await sync_to_async(mark_bot_active)(message.from_user.id)
    user = await sync_to_async(usta_by_telegram)(message.from_user.id)
    if user:
        await send_login_link(message, user)
        return
    await message.answer(
        "Assalomu alaykum! IRONEX kabinetiga kirish uchun pastdagi tugma bilan telefon "
        "raqamingizni yuboring.",
        reply_markup=SEND_CONTACT,
    )


@router.message(CommandStart(deep_link=True))
async def start_with_token(message: Message, command: CommandObject) -> None:
    token, telegram_id = command.args or "", message.from_user.id
    await sync_to_async(mark_bot_active)(telegram_id)
    user = await sync_to_async(link_by_token)(token, telegram_id, message.from_user.username or "")
    if user:
        # Ismi ko'rinsin: havolani birov yuborgan bo'lsa, usta begona kabinet ekanini payqaydi
        await message.answer(
            f"Bu Telegram {user.full_name} kabinetiga ulandi. Xabarlar endi shu yerga keladi."
        )
        return
    await sync_to_async(open_token)(token, telegram_id)
    await message.answer(
        "Tasdiqlash uchun pastdagi tugma bilan telefon raqamingizni yuboring.",
        reply_markup=SEND_CONTACT,
    )


@router.message(F.contact)
async def contact(message: Message) -> None:
    sent = {
        "telegram_id": message.from_user.id,
        "contact_user_id": message.contact.user_id,
        "contact_phone": message.contact.phone_number,
    }
    user = await sync_to_async(usta_by_contact)(**sent, username=message.from_user.username or "")
    if user:
        await message.answer("Raqamingiz tasdiqlandi.", reply_markup=ReplyKeyboardRemove())
        await send_login_link(message, user)
        return
    result = await sync_to_async(confirm_contact)(**sent)
    if result == ContactResult.NOT_OWN_CONTACT:
        await message.answer(
            "Bu sizning kontaktingiz emas. Pastdagi tugma bilan o'z raqamingizni yuboring.",
            reply_markup=SEND_CONTACT,
        )
        return
    await message.answer(REPLIES[result], reply_markup=ReplyKeyboardRemove())


@router.error()
async def failed(event: ErrorEvent) -> None:
    logger.error("Bot xatosi", exc_info=event.exception)
    message = event.update.message
    if message:
        await message.answer("Xizmat vaqtincha ishlamayapti. Birozdan keyin qayta urinib ko'ring.")


async def send_login_link(message: Message, user: User) -> None:
    if not user.is_active:
        await message.answer("Kabinetingiz bloklangan. IRONEX operatoriga murojaat qiling.")
        return
    url = await sync_to_async(create_login_link)(user)
    text = (
        f"{user.full_name}, kabinetingizga kirish havolasi tayyor. U 5 daqiqa va bir marta "
        "ishlaydi, hech kimga yubormang.\n\n"
        "Boshqa qurilmada kirish uchun saytda telefon raqamingizni yozing, kod shu yerga keladi."
    )
    button = InlineKeyboardButton(text="Kabinetga kirish", url=url)
    try:
        await message.answer(
            text,
            reply_markup=InlineKeyboardMarkup(inline_keyboard=[[button]]),
            protect_content=True,  # adashib boshqaga uzatib yuborilmasin
        )
    except TelegramBadRequest:
        # Lokal manzilni Telegram tugmaga qo'ymasligi mumkin: havola matnda ketadi
        await message.answer(
            f"{text}\n\n{url}", link_preview_options=LinkPreviewOptions(is_disabled=True)
        )
