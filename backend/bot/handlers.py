"""Bot biznes qoidasini takrorlamaydi: API ishlatadigan servislarni chaqiradi (docs 3.2)."""

from aiogram import F, Router
from aiogram.filters import CommandObject, CommandStart
from aiogram.types import KeyboardButton, Message, ReplyKeyboardMarkup, ReplyKeyboardRemove
from asgiref.sync import sync_to_async

from modules.applications.services import ContactResult, confirm_contact, open_token
from modules.identity.services import link_by_token, mark_bot_active

router = Router()
# Kontakt so'rash tugmasi faqat shaxsiy chatda ishlaydi
router.message.filter(F.chat.type == "private")

SEND_CONTACT = ReplyKeyboardMarkup(
    keyboard=[[KeyboardButton(text="Raqamni yuborish", request_contact=True)]],
    resize_keyboard=True,
    one_time_keyboard=True,
)
REPLIES = {
    ContactResult.CONFIRMED: "Arizangiz qabul qilindi. Natijani shu yerda yozamiz.",
    ContactResult.MISMATCH: "Raqam arizadagidan boshqa. Operator siz bilan bog'lanadi.",
    ContactResult.TELEGRAM_TAKEN: "Bu Telegram boshqa ustaga ulangan. Operator bog'lanadi.",
    ContactResult.EXPIRED: "Havola muddati tugagan. Saytda arizani qaytadan yuboring.",
}


@router.message(CommandStart(deep_link=True))
async def start_with_token(message: Message, command: CommandObject) -> None:
    token, telegram_id = command.args or "", message.from_user.id
    await sync_to_async(mark_bot_active)(telegram_id)
    if await sync_to_async(open_token)(token, telegram_id):
        await message.answer(
            "Arizani tasdiqlash uchun pastdagi tugma bilan raqamingizni yuboring.",
            reply_markup=SEND_CONTACT,
        )
    elif await sync_to_async(link_by_token)(token, telegram_id, message.from_user.username or ""):
        await message.answer("Telegram kabinetingizga ulandi. Xabarlar endi shu yerga keladi.")
    else:
        await message.answer(REPLIES[ContactResult.EXPIRED])


@router.message(CommandStart())
async def start(message: Message) -> None:
    await sync_to_async(mark_bot_active)(message.from_user.id)
    await message.answer(
        "IRONEX Cashback botiga xush kelibsiz! Usta bo'lib qo'shilish uchun saytda ariza qoldiring."
    )


@router.message(F.contact)
async def contact(message: Message) -> None:
    result = await sync_to_async(confirm_contact)(
        telegram_id=message.from_user.id,
        contact_user_id=message.contact.user_id,
        contact_phone=message.contact.phone_number,
    )
    if result == ContactResult.NOT_OWN_CONTACT:
        await message.answer(
            "Bu sizning kontaktingiz emas. Pastdagi tugma bilan o'z raqamingizni yuboring.",
            reply_markup=SEND_CONTACT,
        )
        return
    await message.answer(REPLIES[result], reply_markup=ReplyKeyboardRemove())
