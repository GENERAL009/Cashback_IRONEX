import asyncio

import pytest
from aiogram import Bot, Dispatcher
from aiogram.client.session.base import BaseSession
from aiogram.exceptions import TelegramBadRequest
from aiogram.types import InlineKeyboardMarkup
from asgiref.sync import sync_to_async
from django.conf import settings
from django.core.cache import cache
from django.db import connections

from bot import handlers
from modules.core.services import set_bot_username
from modules.identity.models import TelegramAccount
from modules.notifications import channels
from modules.notifications.services import notify
from tests.conftest import Api
from tests.test_applications import FORM


class RecordingSession(BaseSession):
    """Telegram o'rnida: yuborilgan xabarlarni yig'adi."""

    def __init__(self, rejects_buttons=False):
        super().__init__()
        self.sent = []
        self.rejects_buttons = rejects_buttons

    async def make_request(self, bot, method, timeout=None):
        if self.rejects_buttons and isinstance(method.reply_markup, InlineKeyboardMarkup):
            raise TelegramBadRequest(method=method, message="BUTTON_URL_INVALID")
        self.sent.append(method)

    async def stream_content(self, *args, **kwargs):
        raise NotImplementedError

    async def close(self):
        pass


dispatcher = Dispatcher()
dispatcher.include_router(handlers.router)


def send(text=None, contact=None, telegram_id=555, **session):
    """Haqiqiy Update botning hamma filtrlaridan o'tadi. Bot yuborgan xabarlar qaytadi."""
    user = {"id": telegram_id, "is_bot": False, "first_name": "Jasur", "username": "jasur"}
    message = {
        "message_id": 1,
        "date": 0,
        "chat": {"id": telegram_id, "type": "private"},
        "from": user,
    }
    if text:
        message["text"] = text
    if contact:
        owner, phone = contact
        message["contact"] = {"phone_number": phone, "first_name": "J", "user_id": owner}

    async def run():
        bot = Bot("1:test", session=RecordingSession(**session))
        await dispatcher.feed_raw_update(bot, {"update_id": 1, "message": message})
        await sync_to_async(connections.close_all)()
        return bot.session.sent

    return asyncio.run(run())


def login_token(sent):
    [[button]] = sent[-1].reply_markup.inline_keyboard
    assert button.url.startswith(f"{settings.SITE_URL}/kirish/telegram#")
    return button.url.split("#")[1]


def asks_contact(sent):
    return sent[-1].reply_markup.keyboard[0][0].request_contact


@pytest.fixture
def bot(transactional_db, seeded):
    set_bot_username("ironex_bot")


def test_application_is_confirmed_in_bot(bot):
    url = Api().post("/public/applications", FORM | {"channel": "telegram"})["telegram_url"]
    start = f"/start {url.split('start=')[1]}"
    assert asks_contact(send(start))
    wrong = send(contact=(777, "998901112233"))
    assert "kontaktingiz emas" in wrong[-1].text
    assert asks_contact(wrong)
    assert "qabul qilindi" in send(contact=(555, "998901112233"))[-1].text


def test_usta_logs_in_with_contact(bot, usta):
    login_url = Api().get("/auth/telegram")["url"]
    assert login_url == "https://t.me/ironex_bot?start=kirish"
    assert asks_contact(send("/start kirish"))
    sent = send(contact=(555, usta.user.phone.lstrip("+")))
    assert (sent[-1].protect_content, "Jasur Karimov" in sent[-1].text) == (True, True)
    token = login_token(sent)

    browser = Api()
    assert browser.post("/auth/telegram/verify", {"token": token})["role"] == "usta"
    assert browser.get("/usta/me")["telegram_linked"] is True
    # Havola bir martalik
    body = {"token": token}
    assert Api().error("post", "/auth/telegram/verify", body, status=401) == "invalid_link"
    # Ulangan Telegramdan raqam qayta so'ralmaydi
    for text in ("/start", "/start kirish", "/kirish"):
        token = login_token(send(text))
    assert Api().post("/auth/telegram/verify", {"token": token})["id"] == str(usta.user.pk)


def test_link_sent_by_stranger_does_not_open_his_browser(bot, usta):
    """Begona odam havolani ustaga yuboradi, usta kontaktini beradi: begona brauzer kirmaydi."""
    stranger = Api()
    url = stranger.get("/auth/telegram")["url"]
    assert url == Api().get("/auth/telegram")["url"]
    send(f"/start {url.split('start=')[1]}")
    send(contact=(555, usta.user.phone))
    stranger.get("/auth/me", status=401)
    # Birovning kontakti bilan ham kirib bo'lmaydi
    sent = send(contact=(555, usta.user.phone), telegram_id=777)
    assert "kontaktingiz emas" in sent[-1].text
    assert asks_contact(send("/kirish", telegram_id=777))


def test_login_link_expires(bot, usta, admin_api):
    token = login_token(send(contact=(555, usta.user.phone)))
    admin_api.post(f"/staff/ustas/{usta.pk}/block", {"reason": "Tekshiruv"})
    body = {"token": token}
    assert Api().error("post", "/auth/telegram/verify", body, status=401) == "invalid_link"
    assert "bloklangan" in send("/kirish")[-1].text
    assert "bloklangan" in send(contact=(555, usta.user.phone))[-1].text

    admin_api.post(f"/staff/ustas/{usta.pk}/unblock", {"reason": "Tekshirildi"})
    body = {"token": login_token(send("/kirish"))}
    cache.clear()  # 5 daqiqa o'tdi
    assert Api().error("post", "/auth/telegram/verify", body, status=401) == "invalid_link"


def test_bot_does_not_reveal_registered_phone(bot, usta):
    """Birovning raqami bilan ariza qoldirgan odam botdan ham hech narsa bilmaydi."""
    answers = []
    for phone in ("+998935557788", usta.user.phone):
        body = FORM | {"channel": "telegram", "phone": phone}
        url = Api().post("/public/applications", body)["telegram_url"]
        replies = send(f"/start {url.split('start=')[1]}", telegram_id=777)
        replies += send(contact=(777, "+998935550000"), telegram_id=777)
        answers.append([reply.text for reply in replies])
    assert answers[0] == answers[1]


def test_unknown_phone_and_staff(bot, operator):
    for phone in ("+998935550000", "+79161234567", operator.phone):
        sent = send(contact=(555, phone))
        assert "ro'yxatida yo'q" in sent[-1].text
        assert f"{settings.SITE_URL}/ariza" in sent[-1].text


def test_link_goes_as_text_if_button_is_rejected(bot, usta):
    sent = send(contact=(555, usta.user.phone), rejects_buttons=True)
    token = sent[-1].text.split("/kirish/telegram#")[1]
    assert sent[-1].link_preview_options.is_disabled
    assert Api().post("/auth/telegram/verify", {"token": token})["role"] == "usta"


def test_contact_fixes_wrong_link(bot, usta, make_usta):
    """Usta birov yuborgan "Telegramni ulash" havolasini bosgan bo'lsa ham, o'ziga qaytadi."""
    other = make_usta("Olim")
    url = Api(other.user).post("/usta/me/telegram-link")["telegram_url"]
    assert "Olim Karimov" in send(f"/start {url.split('start=')[1]}")[-1].text
    token = login_token(send(contact=(555, usta.user.phone)))
    assert Api().post("/auth/telegram/verify", {"token": token})["full_name"] == "Jasur Karimov"
    assert TelegramAccount.objects.get().user == usta.user


def test_no_bot_no_link(seeded):
    assert Api().get("/auth/telegram") == {"url": None}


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


def test_bot_answers_when_login_fails(bot, usta, monkeypatch):
    send(contact=(555, usta.user.phone))
    monkeypatch.setattr(handlers, "create_login_link", lambda user: 1 / 0)
    assert "vaqtincha ishlamayapti" in send("/kirish")[-1].text
