"""Namuna ma'lumotni haqiqiy servislar orqali, "o'tmishda" bajarib yaratadi.

Avval hamma amal vaqti bilan rejaga yoziladi, keyin tartib bilan bajariladi. Har amal paytida
`timezone.now` o'sha vaqtni qaytaradi, shuning uchun balans, bosqich, reyting va jurnal
bir-biriga mos chiqadi.
"""

from collections.abc import Callable, Iterator
from contextlib import contextmanager
from datetime import date, datetime, timedelta
from pathlib import Path

from django.conf import settings
from django.contrib.auth.hashers import UNUSABLE_PASSWORD_PREFIX, make_password
from django.core.files import File
from django.utils import timezone

from modules.applications.models import Application
from modules.catalog.models import ProductCategory
from modules.catalog.services import save_image
from modules.core import crypto
from modules.core.services import get_setting, update_settings
from modules.core.timeutils import day_start, month_start, previous_month
from modules.crm import services as crm
from modules.crm.models import Client, Lead, Usta
from modules.identity.models import User
from modules.leaderboard.services import freeze
from modules.loyalty import services as loyalty
from modules.loyalty.models import CoinEntry
from modules.notifications.models import Notification, OutboxEvent
from modules.promo import services as promo
from modules.promo.models import Promocode, SpinGrant, SpinResult
from modules.rewards import services as rewards
from modules.rewards.models import Gift, GiftClaim

from . import data

IMAGES = Path(__file__).parent / "images"
PRICES = {key: price for key, _, _, price, _ in data.GIFTS if price}
CHUNK_COINS = 900_000  # bir martada berilgan coin taxminan shundan oshmaydi
DAY = timedelta(days=1)


@contextmanager
def clock(moment: datetime) -> Iterator[None]:
    real = timezone.now
    timezone.now = lambda: moment
    try:
        yield
    finally:
        timezone.now = real


def demo_phone(name: str) -> str:
    if name == data.JASUR:
        return data.JASUR_PHONE
    index = next(i for i, row in enumerate(data.USTAS) if row.name == name)
    return f"+99891{2_340_000 + index * 11_173}"


def add_missing_passwords() -> None:
    """Parolli kirishdan oldin yaratilgan namuna bazasi uchun. Haqiqiy ustalarga tegmaydi."""
    password_hash = make_password(data.USTA_PASSWORD)
    for row in data.USTAS:
        User.objects.filter(
            phone=demo_phone(row.name),
            full_name=row.name,
            password__startswith=UNUSABLE_PASSWORD_PREFIX,
        ).update(password=password_hash)


class DemoBuilder:
    def __init__(self, now: datetime | None = None):
        self.now = now or timezone.now()
        self.today = timezone.localdate(self.now)
        self.month = month_start(self.today)
        self.password_hash = make_password(data.USTA_PASSWORD)  # bittasi hammaga: xeshlash sekin
        self.steps: list[tuple[datetime, int, Callable[[], None]]] = []
        self.ustas: dict[str, Usta] = {}
        self.gifts: dict[str, Gift] = {}
        self.staff: dict[str, User] = {}
        self.documents = 0

    # --- Reja -----------------------------------------------------------------------------

    def at(self, moment: datetime, action: Callable[[], None]) -> None:
        self.steps.append((min(moment, self.now), len(self.steps), action))

    def ago(self, days: float = 0, **delta) -> datetime:
        return self.now - timedelta(days=days, **delta)

    def _between(self, start: datetime, end: datetime, fraction: float) -> datetime:
        """Oraliqdagi vaqt. Oraliq uzun bo'lsa, ish soatiga suriladi."""
        moment = timezone.localtime(start + (end - start) * fraction)
        if end - start < 10 * DAY:
            return moment  # bir kunda bir necha amal bor, ularning tartibi buzilmasin
        tidy = moment.replace(hour=9 + round(fraction * 97) % 9, minute=round(fraction * 991) % 60)
        return tidy if start <= tidy < end else moment

    def _month_windows(self) -> tuple[tuple[datetime, datetime], tuple[datetime, datetime]]:
        """Joriy oyda coin berilgan davr: bugungacha va bugun."""
        midnight, start = day_start(self.today), day_start(self.month)
        if start == midnight:
            middle = midnight + (self.now - midnight) / 2
            return (midnight, middle), (middle, self.now)
        return (start, midnight), (midnight, self.now)

    def build(self) -> None:
        events = set(OutboxEvent.objects.values_list("pk", flat=True))
        self._staff()
        with clock(self._registered(max(row.months_ago for row in data.USTAS)) - DAY):
            self._catalogue()
        for index, row in enumerate(data.USTAS):
            self.at(self._registered(row.months_ago, index), lambda r=row: self._register(r))
            if row.name == data.JASUR:
                self._jasur()
            else:
                self._history(index, row)
        self._orders()
        self._queues()
        for moment, _, action in sorted(self.steps, key=lambda step: step[:2]):
            with clock(moment):
                action()
        self._finish()
        # Bir yillik amallar haqida ustalarga birdaniga xabar yig'ilib qolmasin
        OutboxEvent.objects.exclude(pk__in=events).delete()

    # --- Asosiy yozuvlar ------------------------------------------------------------------

    def _staff(self) -> None:
        for phone, name, role, blocked in data.STAFF:
            # Kirish faqat bitta operatorga ochiq, qolganlari ro'yxat uchun
            password = settings.DEV_ADMIN_PASSWORD if phone == data.OPERATOR_PHONE else None
            user = User.objects.filter(phone=phone).first() or User.objects.create_user(
                phone, password, role=role, full_name=name
            )
            if blocked:
                User.objects.filter(pk=user.pk).update(status=User.Status.BLOCKED)
            self.staff[phone] = user
        self.admin = self.staff["+998900000001"]
        self.operator = self.staff[data.OPERATOR_PHONE]

    def _catalogue(self) -> None:
        self.categories = dict(ProductCategory.objects.values_list("code", "pk"))
        images = {}
        for key, name, image, price, _ in data.GIFTS:
            if image not in images:
                with open(IMAGES / f"{image}.webp", "rb") as file:
                    images[image] = save_image(actor=self.admin, file=File(file))
            # Bir yillik topshirishlarga yetsin, haqiqiy soni oxirida qo'yiladi
            self.gifts[key] = Gift.objects.create(
                name=name, image=images[image], coin_price=price, stock=10_000
            )
        campaign = promo.create_campaign(
            actor=self.admin,
            name="Yangi ustalar g'ildiragi",
            new_usta_spins=1,
            spin_ttl_days=30,
            segments=[
                {
                    "prize_type": prize,
                    "value": value,
                    "weight": weight,
                    "remaining": remaining,
                    "gift_id": self.gifts[gift].pk if gift else None,
                }
                for prize, value, weight, remaining, gift in data.WHEEL
            ],
        )
        promo.activate_campaign(actor=self.admin, campaign_id=campaign.pk)
        self.campaign = campaign
        for code, kind, value, days, total, used, active in data.PROMOCODES:
            Promocode.objects.create(
                code=code,
                type=kind,
                value=value,
                valid_from=timezone.now(),
                valid_to=self.now + timedelta(days=days),
                max_total=total,
                used_count=used,
                is_active=active,
            )

    def _registered(self, months_ago: int, index: int = 0) -> datetime:
        month = self.month
        for _ in range(months_ago):
            month = previous_month(month)
        return day_start(month) + timedelta(days=2 + index * 5 % 7, hours=11, minutes=15)

    def _register(self, row: data.UstaRow) -> None:
        first_name, last_name = row.name.split()
        usta = crm.create_usta(
            phone=demo_phone(row.name),
            first_name=first_name,
            last_name=last_name,
            region=row.region,
            district="",
            experience_years=row.experience,
            specialties=["profnastil"],
        )
        User.objects.filter(pk=usta.user_id).update(password=self.password_hash)
        promo.grant_new_usta_spins(usta.pk)
        self.ustas[row.name] = usta

    # --- Coin berish ----------------------------------------------------------------------

    def grant(self, usta: str, moment: datetime, amount: int, reason: str) -> None:
        self.at(
            moment,
            lambda: loyalty.grant_coins(
                actor=self.admin, usta_id=self.ustas[usta].pk, amount=amount, reason=reason
            ),
        )

    # --- Ustalar tarixi -------------------------------------------------------------------

    def _history(self, index: int, row: data.UstaRow) -> None:
        """Coin shunday beriladiki, oylik va jami coin bilan balans jadvaldagidek chiqadi."""
        incomes = self._incomes(index, row)
        for number, (moment, coins) in enumerate(incomes):
            category = data.CATEGORIES[(index + number) % len(data.CATEGORIES)]
            self.grant(row.name, moment, coins, data.GRANT_REASONS[category])
        self._spending(index, row, incomes)

    def _incomes(self, index: int, row: data.UstaRow) -> list[tuple[datetime, int]]:
        """Coin berilgan vaqtlar va miqdorlar."""
        past = self._split(row.coins - row.month_coins, index)
        start = self._registered(row.months_ago, index) + 3 * DAY
        end = day_start(self.month)
        incomes = [
            # Daraja: oxirgi oylarda coin ko'proq berilgan, savdo o'sib boradi
            (self._between(start, end, ((number + 0.5) / len(past)) ** 0.6), amount)
            for number, amount in enumerate(past)
        ]
        before, today = self._month_windows()
        count = 2 + index % 3
        incomes += [
            (self._between(*before, (number + 0.3 + index * 0.02) / count), amount)
            for number, amount in enumerate(self._share(row.month_coins - row.today_coins, count))
        ]
        if row.today_coins:
            incomes.append((self._between(*today, 0.3 + index * 0.02), row.today_coins))
        return sorted(incomes)

    @staticmethod
    def _split(total: int, seed: int) -> list[int]:
        """Coinni bir martada beriladigan bo'laklarga bo'ladi."""
        amounts = []
        while rest := total - sum(amounts):
            size = CHUNK_COINS * (10 - (seed + len(amounts)) % 4) // 10
            amounts.append(min(size, rest))
        return amounts

    @staticmethod
    def _share(total: int, count: int) -> list[int]:
        """Teng bo'lmagan, lekin yig'indisi aniq bo'laklar."""
        weights = [4 + number * 3 % 5 for number in range(count)]
        amounts = [total * weight // sum(weights) // 5_000 * 5_000 for weight in weights]
        amounts[-1] += total - sum(amounts)
        return amounts

    def _spending(self, index: int, row: data.UstaRow, incomes: list[tuple[datetime, int]]) -> None:
        """Balans jadvaldagidek bo'lishi uchun qolgan coin sovg'alarga sarflangan bo'ladi."""
        fixed = self._fixed_purchases().get(row.name)
        rest = sum(coins for _, coins in incomes) - row.balance - (PRICES[fixed[0]] if fixed else 0)
        wanted = []
        while rest > 0:
            options = [key for key, price in PRICES.items() if price <= rest] or ["kettle"]
            key = max(options, key=PRICES.get)
            wanted.append(key)
            rest -= PRICES[key]
        opening = -rest
        if opening:
            self.grant(
                row.name,
                self._registered(row.months_ago, index) + timedelta(hours=1),
                opening,
                "Eski daftardagi qoldiq",
            )

        balance = opening
        reserve = PRICES[fixed[0]] if fixed else 0
        for number, (moment, coins) in enumerate(incomes):
            balance += coins
            if fixed and moment > fixed[1]:
                reserve = 0
            later = sum(c for m, c in incomes[number + 1 :] if fixed and m <= fixed[1])
            for key in list(wanted):
                price = PRICES[key]
                if balance >= price and balance - price + later >= reserve:
                    self.buy(row.name, key, moment + timedelta(minutes=40))
                    wanted.remove(key)
                    balance -= price
            if fixed and reserve and moment <= fixed[1] and not later:
                balance -= reserve
                reserve = 0
        if fixed:
            self.buy(row.name, *fixed)

    def _fixed_purchases(self) -> dict[str, tuple[str, datetime, str]]:
        """Ekranda ko'rinadigan so'rovlar: sovg'a, vaqti, yakuniy holati."""
        return {
            "Bekzod Rahimov": ("microwave", self.ago(days=1, hours=1), "requested"),
            "Rustam Tursunov": ("drill", self.ago(days=1, hours=3), "requested"),
            "Jamshid Komilov": ("kettle", self.ago(days=2, hours=2), "requested"),
            "Anvar Saidov": ("vacuum", self.ago(days=11), "delivered"),
        }

    def buy(self, usta: str, gift: str, moment: datetime, status: str = "delivered", code=""):
        claim_id = None

        def request():
            nonlocal claim_id
            claim_id = rewards.buy_gift(usta_id=self.ustas[usta].pk, gift_id=self.gifts[gift].pk).pk

        def prepare():
            rewards.approve_claim(actor=self.operator, claim_id=claim_id)
            rewards.mark_ready(actor=self.operator, claim_id=claim_id)
            if code:
                GiftClaim.objects.filter(pk=claim_id).update(pickup_code=crypto.encrypt(code))

        def deliver():
            claim = GiftClaim.objects.get(pk=claim_id)
            secret = rewards.pickup_code(claim)
            rewards.deliver_claim(actor=self.operator, claim_id=claim_id, code=secret)

        self.at(moment, request)
        if status != "requested":
            self.at(moment + timedelta(hours=1), prepare)
        if status == "delivered":
            self.at(moment + timedelta(hours=2), deliver)

    # --- Jasur: mijoz rasmlaridagi usta ---------------------------------------------------

    def _jasur(self) -> None:
        me, reasons = data.JASUR, data.GRANT_REASONS
        start, end = self._registered(9, 3) + 3 * DAY, day_start(self.month)
        before, today = self._month_windows()
        first, third = self._between(start, end, 0.05), self._between(start, end, 0.4)
        for moment, coins, category in (
            (first, 800_000, "profnastil"),
            (first + 3 * DAY, 840_000, "profnastil"),
            (third, 210_000, "gibka"),
            (end - 12.6 * DAY, 165_000, "profnastil"),
            (end - 5.5 * DAY, 300_000, "profnastil"),
            (self._between(*before, 0.4), 675_000, "rezka"),
            (self._between(*before, 0.6), 525_000, "profnastil"),
            (self._between(*today, 0.4), 475_000, "profnastil"),
        ):
            self.grant(me, moment, coins, reasons[category])

        self.buy(me, "vacuum", first + 4 * DAY)
        self.buy(me, "kettle", third + DAY)
        self.at(end - timedelta(days=19, hours=5), self._jasur_spin)
        self.buy(me, "drill", self._between(*before, 0.5))
        self.at(
            self._between(*before, 0.75),
            lambda: promo.redeem(usta_id=self.ustas[me].pk, code="IRONEX50"),
        )
        self.buy(me, "kettle", self._between(*before, 0.85), status="ready", code="482916")
        self.at(
            self.ago(1),
            lambda: promo.grant_spins(self.ustas[me].pk, 1, SpinGrant.Reason.PROMO),
        )
        self.at(self.ago(3), lambda: self._message(me, "leaderboard.progress", read=True))
        self.at(self.ago(1), lambda: self._message(me, "gift.ready"))
        self.at(self.now, lambda: self._message(me, "coins.granted"))

    def _jasur_spin(self) -> None:
        usta = self.ustas[data.JASUR]
        promo.grant_spins(usta.pk, 1, SpinGrant.Reason.PROMO)
        grant = promo.available_spins(usta.pk).first()
        grant.used_at = timezone.now()
        grant.save(update_fields=["used_at"])
        segment = self.campaign.segments.get(value=10_000)
        result = SpinResult.objects.create(
            grant=grant, segment=segment, idempotency_key=f"{usta.pk}:demo"
        )
        loyalty.post_coins(
            usta_id=usta.pk,
            amount=segment.value,
            kind=CoinEntry.Kind.ROULETTE,
            idempotency_key=f"spin:{result.pk}",
            ref_type="spin_result",
            ref_id=result.pk,
        )

    def _message(self, usta: str, template: str, read: bool = False) -> None:
        title, text = {
            "gift.ready": (
                "Sovg'angiz tayyor",
                "Elektr choynakni IRONEX ofisidan olib ketishingiz mumkin.",
            ),
            "coins.granted": (
                "Coin berildi",
                "Sizga 475 000 coin berildi. Sabab: Profnastil savdosi uchun",
            ),
            "leaderboard.progress": (
                "3-o'ringacha 100 000 coin qoldi",
                "Oy tugashiga hali vaqt bor.",
            ),
        }[template]
        Notification.objects.create(
            user=self.ustas[usta].user,
            template=template,
            title=title,
            text=text,
            read_at=timezone.now() if read else None,
        )

    # --- Zakazlar, so'rovlar va navbatlar -------------------------------------------------

    def order(
        self,
        client: tuple[str, str],
        category: str,
        amount: int,
        created: datetime,
        *,
        status: str = "completed",
        paid: int = 100,
    ) -> None:
        def run():
            self.documents += 1
            order = crm.create_order(
                actor=self.operator,
                client_id=None,
                client_phone=client[1],
                client_name=client[0],
                lead_id=None,
                usta_id=None,
                document_ref=f"SH-{self.documents}",
                service_amount=0,
                note="",
                items=[
                    {
                        "category_id": self.categories[category],
                        "title": category.capitalize(),
                        "quantity": max(amount // 180_000, 1),
                        "unit": "dona" if category == "stellaj" else "m2",
                        "amount": amount,
                    }
                ],
            )
            path = {
                "draft": [],
                "confirmed": ["confirmed"],
                "in_production": ["confirmed", "in_production"],
                "completed": ["confirmed", "in_production", "completed"],
                "cancelled": ["confirmed", "cancelled"],
            }[status]
            if paid:
                crm.add_payment(
                    actor=self.operator,
                    order_id=order.pk,
                    amount=amount * paid // 100,
                    method="transfer" if amount > 20_000_000 else "cash",
                    paid_at=None,
                )
            for step in path:
                crm.transition_order(actor=self.operator, order_id=order.pk, status=step)

        self.at(created, run)

    def _month_orders(self, month: date, start: datetime, end: datetime, total: int) -> None:
        count = 12
        for number, amount in enumerate(self._share(total, count)):
            seed = month.month * 5 + number
            name = data.CLIENT_NAMES[seed % len(data.CLIENT_NAMES)]
            phone = f"+99895{month:%y%m}{number:03d}"
            category = data.CATEGORIES[seed % len(data.CATEGORIES)]
            moment = self._between(start, end, (number + 0.5) / count)
            self.order((name, phone), category, amount, moment)

    def _orders(self) -> None:
        end = day_start(self.month)
        self._month_orders(self.month, end, self.now, data.CURRENT_MONTH_SALES)
        month = self.month
        for total in reversed(data.MONTHLY_SALES):
            month = previous_month(month)
            start = day_start(month)
            self._month_orders(month, start, end, total)
            end = start
        phones = {row[0]: row[1] for row in data.LEADS}
        for number, (name, category, amount, status, paid, days) in enumerate(data.OPEN_ORDERS):
            client = name, phones.get(name, f"+99893441{number:04d}")
            created = self.ago(days, hours=3)
            self.order(client, category, amount, created, status=status, paid=paid)

    def _lead(self, name, phone, note, status, _):
        client, _ = Client.objects.get_or_create(phone=phone, defaults={"full_name": name})
        lead = Lead.objects.create(client=client, note=note)
        if status in ("contacted", "lost"):
            crm.update_lead(actor=self.operator, lead_id=lead.pk, changes={"status": status})

    def _queues(self) -> None:
        """Admin panelda ish kutayotgan yozuvlar."""
        diyor, timur = (
            next(row.name for row in data.USTAS if row.name.startswith(name))
            for name in ("Diyor", "Timur")
        )
        for row in data.LEADS:
            self.at(self.ago(hours=row[-1]), lambda r=row: self._lead(*r))
        self.at(self.ago(1, hours=4), lambda: self._request_won_gift(diyor))
        self.at(self.ago(2, hours=1), lambda: self._request_won_gift(timur))
        self.at(
            self.ago(4),
            lambda: crm.block_usta(
                actor=self.admin,
                usta=self.ustas[data.BLOCKED],
                blocked=True,
                reason="Boshqa odam nomidan ariza topshirgan",
            ),
        )
        for row in data.APPLICATIONS:
            self.at(self.ago(0, minutes=row[-1]), lambda r=row: self._application(*r))

    def _request_won_gift(self, usta: str) -> None:
        """Ruletkada yutilgan sovg'a, usta uni so'ragan."""
        usta_id = self.ustas[usta].pk
        claim = rewards.grant_roulette_gift(
            usta_id=usta_id, gift_id=self.gifts["screwdriver"].pk, source_id=self.campaign.pk
        )
        rewards.request_gift(usta_id=usta_id, claim_id=claim.pk)

    def _application(self, *row) -> None:
        first, last, phone, age, years, roofs, team, objects, warranty, confirmed, minutes = row
        # Kafolat bergan usta ikki buyurtmachi raqamini qoldiradi. Raqamlar o'ylab topilgan
        clients = [f"+99890000{minutes:04}", f"+99891000{minutes:04}"] if warranty == "Ha" else []
        Application.objects.create(
            first_name=first,
            last_name=last,
            phone=phone,
            age=age,
            experience_years=years,
            specialties=roofs.split(", "),
            team_size=team,
            monthly_objects=objects,
            warranty=warranty,
            reference_phones=clients,
            phone_confirmed=confirmed,
            consent_at=timezone.now(),
        )

    # --- Yakun ----------------------------------------------------------------------------

    def _finish(self) -> None:
        for key, _, _, _, stock in data.GIFTS:
            Gift.objects.filter(pk=self.gifts[key].pk).update(stock=stock)
        for code, _, _, _, _, used, _ in data.PROMOCODES:
            Promocode.objects.filter(code=code).update(used_count=used)
        pickup = {"pickup_address": "IRONEX ofisi", "pickup_hours": "09:00–18:00"}
        update_settings({key: value for key, value in pickup.items() if not get_setting(key)})
        month = self.month
        for _ in range(12):
            month = previous_month(month)
            freeze(month)
