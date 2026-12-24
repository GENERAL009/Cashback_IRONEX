"""Telegram bot: alohida jarayon, lekin API bilan bitta kod bazasi va bitta servislar."""

import asyncio
import logging
import os

import django

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from aiogram import Bot, Dispatcher  # noqa: E402
from django.conf import settings  # noqa: E402

from bot.handlers import router  # noqa: E402

logger = logging.getLogger("bot")


async def main() -> None:
    if not settings.TELEGRAM_BOT_TOKEN:
        logger.warning("TELEGRAM_BOT_TOKEN berilmagan, bot kutib turibdi")
        await asyncio.Event().wait()

    dispatcher = Dispatcher()
    dispatcher.include_router(router)
    # Lokal muhitda polling. Serverda webhook ga o'tiladi (docs/06-api.md, 6.2)
    await dispatcher.start_polling(Bot(settings.TELEGRAM_BOT_TOKEN))


if __name__ == "__main__":
    asyncio.run(main())
