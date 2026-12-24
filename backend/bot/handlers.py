from aiogram import Router
from aiogram.filters import CommandStart
from aiogram.types import Message

router = Router()


# TODO(2-bosqich): token va kontaktni tekshirish (docs/03-oqimlar.md, 3.2)
@router.message(CommandStart())
async def start(message: Message) -> None:
    await message.answer("IRONEX Cashback botiga xush kelibsiz!")
