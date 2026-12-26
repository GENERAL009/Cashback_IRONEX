"""Bot faqat bitta ish qiladi: kontaktni so'raydi va saytga kirish kodini yozadi."""

import logging

from aiogram import F, Router
from aiogram.types import (
    ErrorEvent,
    KeyboardButton,
    Message,
    ReplyKeyboardMarkup,
    ReplyKeyboardRemove,
)
from asgiref.sync import sync_to_async

from modules.core.errors import AppError
from modules.identity.otp import telegram_code

logger = logging.getLogger("bot")
router = Router()
# Kontakt so'rash tugmasi faqat shaxsiy chatda ishlaydi
router.message.filter(F.chat.type == "private")

SEND_CONTACT = ReplyKeyboardMarkup(
    keyboard=[[KeyboardButton(text="📱 Kontaktni yuborish", request_contact=True)]],
    resize_keyboard=True,
    one_time_keyboard=True,
)


@router.message(F.contact)
async def contact(message: Message) -> None:
    # Boshqa odamning kontaktini yuborish mumkin. Maydon kelmasa ham rad etiladi
    if message.contact.user_id != message.from_user.id:
        await message.answer(
            "Bu sizning kontaktingiz emas. Pastdagi tugma bilan o'zingiznikini yuboring.",
            reply_markup=SEND_CONTACT,
        )
        return
    try:
        code = await sync_to_async(telegram_code)(message.contact.phone_number)
    except AppError as error:
        await message.answer(error.message)
        return
    if code is None:
        await message.answer(
            "Bu raqam bilan saytga kirish boshlanmagan. Saytda shu Telegram ochilgan raqamni "
            "yozing, keyin pastdagi tugmani yana bosing.",
            reply_markup=SEND_CONTACT,
        )
        return
    await message.answer(
        # <code>: ustiga bosilsa, nusxa olinadi
        f"IRONEX saytiga kirish kodi: <code>{code}</code>\n\n"
        "Uni saytdagi oynaga yozing. Kod 3 daqiqa ishlaydi, uni hech kimga bermang.",
        parse_mode="HTML",
        reply_markup=ReplyKeyboardRemove(),
    )


@router.message()
async def ask_contact(message: Message) -> None:
    await message.answer(
        "Assalomu alaykum! IRONEX saytiga kirish kodini olish uchun pastdagi tugma bilan "
        "kontaktingizni yuboring.",
        reply_markup=SEND_CONTACT,
    )


@router.error()
async def failed(event: ErrorEvent) -> None:
    logger.error("Bot xatosi", exc_info=event.exception)
    message = event.update.message
    if message:
        await message.answer("Xizmat vaqtincha ishlamayapti. Birozdan keyin qayta urinib ko'ring.")
