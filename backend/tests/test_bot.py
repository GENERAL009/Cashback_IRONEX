import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from asgiref.sync import sync_to_async
from django.db import connections

from bot import handlers
from modules.core.services import set_bot_username
from modules.identity.models import TelegramAccount
from modules.notifications import channels
from modules.notifications.services import notify
from tests.conftest import Api
from tests.test_applications import FORM


def message(contact=None):
    user = SimpleNamespace(id=555, username="jasur")
    return SimpleNamespace(from_user=user, contact=contact, answer=AsyncMock())


def reply(handler, *args, **kwargs):
    async def run():
        await handler(*args, **kwargs)
        await sync_to_async(connections.close_all)()

    asyncio.run(run())
    return args[0].answer.await_args.args[0]


@pytest.mark.django_db(transaction=True)
def test_bot_conversation(seeded):
    set_bot_username("ironex_bot")
    url = Api().post("/public/applications", FORM | {"channel": "telegram"})["telegram_url"]
    command = SimpleNamespace(args=url.split("start=")[1])
    assert "raqamingizni yuboring" in reply(handlers.start_with_token, message(), command)
    wrong = SimpleNamespace(user_id=777, phone_number="998901112233")
    assert "kontaktingiz emas" in reply(handlers.contact, message(wrong))
    own = SimpleNamespace(user_id=555, phone_number="998901112233")
    assert "qabul qilindi" in reply(handlers.contact, message(own))
    # Havola ikkinchi marta ishlamaydi
    assert "muddati tugagan" in reply(handlers.start_with_token, message(), command)
    assert "xush kelibsiz" in reply(handlers.start, message())


def test_blocked_bot_falls_back_to_sms(usta, settings, monkeypatch):
    settings.TELEGRAM_BOT_TOKEN = "test"
    account = TelegramAccount.objects.create(telegram_id=555, user=usta.user)
    sms = []
    monkeypatch.setattr(channels, "send_sms", lambda phone, text: sms.append(text))

    def blocked(*args):
        raise channels.ChannelUnavailable

    monkeypatch.setattr(channels, "send_telegram", blocked)
    notify(usta.user, "cashback.pending", "muhim emas")
    assert sms == []
    notify(usta.user, "gift.ready", "tayyor", sms=True)
    assert sms == ["tayyor"]
    account.refresh_from_db()
    assert account.bot_blocked is True
