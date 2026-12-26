"""Telegram bot: alohida jarayon, lekin API bilan bitta kod bazasi va bitta servislar."""

import asyncio
import logging
import os

import django

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from aiogram import Bot, Dispatcher  # noqa: E402
from aiogram.types import BotCommand  # noqa: E402
from asgiref.sync import sync_to_async  # noqa: E402
from django.conf import settings  # noqa: E402

from bot.handlers import router  # noqa: E402
from modules.core.services import set_bot_username  # noqa: E402
from modules.identity.services import LOGIN_COMMAND  # noqa: E402

logger = logging.getLogger("bot")


async def main() -> None:
    if not settings.TELEGRAM_BOT_TOKEN:
        logger.warning("TELEGRAM_BOT_TOKEN berilmagan, bot kutib turibdi")
        # Token olib tashlangan bo'lsa, sayt ishlamaydigan botga yo'naltirmasin
        await sync_to_async(set_bot_username)("")
        await asyncio.Event().wait()

    dispatcher = Dispatcher()
    dispatcher.include_router(router)
    bot = Bot(settings.TELEGRAM_BOT_TOKEN)
    # Saytdagi t.me havolalari shu nomdan yasaladi, uni qo'lda sozlash shart emas
    await sync_to_async(set_bot_username)((await bot.me()).username)
    await bot.set_my_commands([BotCommand(command=LOGIN_COMMAND, description="Kabinetga kirish")])
    # Lokal muhitda polling. Serverda webhook ga o'tiladi (docs/06-api.md, 6.2)
    await dispatcher.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(main())
