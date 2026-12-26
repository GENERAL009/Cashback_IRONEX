"""SMS kelmasa, kodni Telegram bot beradi (docs 3.4)."""

import asyncio
import re
from datetime import timedelta

import pytest
from aiogram import Bot, Dispatcher
from aiogram.client.session.base import BaseSession
from asgiref.sync import sync_to_async
from django.db import connections

from bot import handlers
from modules.core.services import set_bot_username
from modules.identity.models import LoginCode
from modules.notifications import sms
from modules.notifications.models import SmsMessage
from tests.conftest import Api, enter_code, request_code


class RecordingSession(BaseSession):
    """Telegram o'rnida: yuborilgan xabarlarni yig'adi."""

    def __init__(self):
        super().__init__()
        self.sent = []

    async def make_request(self, bot, method, timeout=None):
        self.sent.append(method)

    async def stream_content(self, *args, **kwargs):
        raise NotImplementedError

    async def close(self):
        pass


dispatcher = Dispatcher()
dispatcher.include_router(handlers.router)


def send(text=None, contact=None, telegram_id=555, chat="private"):
    """Haqiqiy Update botning hamma filtrlaridan o'tadi. Bot yuborgan xabar qaytadi."""
    message = {
        "message_id": 1,
        "date": 0,
        "chat": {"id": telegram_id, "type": chat},
        "from": {"id": telegram_id, "is_bot": False, "first_name": "Jasur"},
    }
    if text:
        message["text"] = text
    if contact:
        owner, phone = contact
        message["contact"] = {"phone_number": phone, "first_name": "J", "user_id": owner}

    async def run():
        bot = Bot("1:test", session=RecordingSession())
        await dispatcher.feed_raw_update(bot, {"update_id": 1, "message": message})
        await sync_to_async(connections.close_all)()
        return bot.session.sent

    sent = asyncio.run(run())
    return sent[-1] if sent else None


def code_from(message):
    return re.search("<code>(.+)</code>", message.text)[1]


def asks_contact(message):
    return message.reply_markup.keyboard[0][0].request_contact


@pytest.fixture
def bot(transactional_db, seeded):
    set_bot_username("ironex_bot")


def test_usta_gets_code_from_bot(bot, usta):
    browser = Api()
    answer = request_code(usta.user.phone, browser)
    assert (answer["sms_status"], answer["telegram_in"]) == ("failed", 0)
    assert answer["telegram_url"] == "https://t.me/ironex_bot?start=kirish"
    assert answer["dev_code"] is None
    assert asks_contact(send("/start kirish"))
    sent = send(contact=(555, usta.user.phone.lstrip("+")))
    assert browser.get(f"/auth/otp/{answer['request_id']}")["telegram_sent"] is True
    # Kod saytga qo'lda yoziladi, sayt o'zi kirib ketmaydi
    browser.get("/auth/me", status=401)
    assert enter_code(answer, code_from(sent), browser)["role"] == "usta"
    # Kirib bo'lgan: yangi kod uchun saytda qaytadan boshlanadi
    assert "boshlanmagan" in send(contact=(555, usta.user.phone)).text


def test_bot_code_replaces_sms_code(bot, usta, monkeypatch):
    monkeypatch.setattr(sms, "is_online", lambda: True)
    answer = request_code(usta.user.phone)
    assert (answer["sms_status"], answer["telegram_in"]) == ("queued", 120)
    old_code = SmsMessage.objects.get().body[-5:]
    enter_code(answer, "AA000", status=400)
    # SMS kutib, kodning muddati ham o'tib ketgan
    LoginCode.objects.update(expires_at=LoginCode.objects.get().created_at)
    code = code_from(send(contact=(555, usta.user.phone)))
    assert SmsMessage.objects.get().status == "expired"
    assert enter_code(answer, old_code, status=400)["attempts_left"] == 4
    assert Api().get(f"/auth/otp/{answer['request_id']}")["expires_in"] > 170
    enter_code(answer, code)


def test_only_own_contact(bot, usta):
    request_code(usta.user.phone)
    for owner in (777, None):
        sent = send(contact=(owner, usta.user.phone))
        assert "kontaktingiz emas" in sent.text
        assert asks_contact(sent)
    assert LoginCode.objects.get().telegram_at is None
    assert send("/start", chat="group") is None


def test_contact_without_login(bot, usta):
    """Saytda boshqa raqam yozilgan yoki kirish ancha oldin boshlangan."""
    answer = request_code(usta.user.phone)
    for phone in ("998939999999", "12025550123"):
        sent = send(contact=(555, phone))
        assert "boshlanmagan" in sent.text
        assert asks_contact(sent)
    login_code = LoginCode.objects.get(pk=answer["request_id"])
    login_code.created_at -= timedelta(minutes=16)
    login_code.save()
    assert "boshlanmagan" in send(contact=(555, usta.user.phone)).text


def test_bot_codes_are_limited(bot, usta):
    request_code(usta.user.phone)
    codes = {code_from(send(contact=(555, usta.user.phone))) for _ in range(5)}
    assert len(codes) == 5
    assert "ko'p urinish" in send(contact=(555, usta.user.phone)).text


def test_bot_survives_errors(bot, usta, monkeypatch):
    def broken(phone):
        raise RuntimeError

    monkeypatch.setattr(handlers, "telegram_code", broken)
    assert "vaqtincha ishlamayapti" in send(contact=(555, usta.user.phone)).text
