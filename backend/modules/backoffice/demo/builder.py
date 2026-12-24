"""Namuna ma'lumotni haqiqiy servislar orqali, "o'tmishda" bajarib yaratadi.

Avval hamma amal vaqti bilan rejaga yoziladi, keyin tartib bilan bajariladi. Har amal paytida
`timezone.now` o'sha vaqtni qaytaradi, shuning uchun balans, ball, bosqich, reyting va jurnal
bir-biriga mos chiqadi.
"""

from collections import defaultdict
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from datetime import datetime, timedelta
from pathlib import Path

from django.conf import settings
from django.core.files import File
from django.utils import timezone

from modules.applications.models import Application
from modules.catalog.models import ProductCategory
from modules.catalog.services import save_image
from modules.core import crypto
from modules.core.services import get_setting, update_settings
from modules.core.timeutils import day_start, month_start, previous_month
from modules.crm import services as crm
from modules.crm.models import Lead, Usta
from modules.identity.models import User
from modules.leaderboard.services import freeze
from modules.loyalty import services as loyalty
from modules.loyalty.models import CashbackAccrual, CoinEntry
from modules.loyalty.rules import SOM_PER_BALL, coins_for
from modules.notifications.models import Notification, OutboxEvent
from modules.promo import services as promo
from modules.promo.models import Promocode, SpinGrant, SpinResult
from modules.rewards import services as rewards
from modules.rewards.models import Gift, GiftClaim, LevelGift

from . import data

IMAGES = Path(__file__).parent / "images"
PRICES = {key: price for key, _, _, price, _ in data.GIFTS if price}
CHUNK_COINS = 900_000  # tasdiq limitidan past, zakazlar shundan oshmasin
DAY = timedelta(days=1)


@contextmanager
def clock(moment: datetime) -> Iterator[None]:
    real = timezone.now
    timezone.now = lambda: moment
    try:
        yield
    finally:
        timezone.now = real


class DemoBuilder:
    def __init__(self, now: datetime | None = None):
        self.now = now or timezone.now()
        self.today = timezone.localdate(self.now)
        self.month = month_start(self.today)
        self.hold = timedelta(days=get_setting("cashback_hold_days"))
        self.steps: list[tuple[datetime, int, Callable[[], None]]] = []
        self.sales = defaultdict(int)  # oy: ustalar olib kelgan savdo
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
        """Joriy oyda ball ochilgan davr: bugungacha va bugun."""
        midnight, start = day_start(self.today), day_start(self.month)
        if start == midnight:
            middle = midnight + (self.now - midnight) / 2
            return (midnight, middle), (middle, self.now)
        if start + self.hold + 2 * DAY < midnight:
            start += self.hold  # zakazlar ham shu oyda bajarilgan bo'lsin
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
        self._queues()
        self._direct_sales()
        for moment, _, action in sorted(self.steps, key=lambda step: step[:2]):
            with clock(moment):
                action()
        self._finish()
        # Eski zakazlar haqida operatorga ham, ustaga ham haqiqiy xabar ketmasin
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
        self.levels = list(loyalty.list_levels())
        images = {}
        for key, name, image, price, _ in data.GIFTS:
            if image not in images:
                with open(IMAGES / f"{image}.webp", "rb") as file:
                    images[image] = save_image(actor=self.admin, file=File(file))
            # Bir yillik topshirishlarga yetsin, haqiqiy soni oxirida qo'yiladi
            self.gifts[key] = Gift.objects.create(
                name=name, image=images[image], coin_price=price, stock=10_000
            )
        for level in self.levels:
            if key := data.LEVEL_GIFTS.get(level.position):
                LevelGift.objects.create(level_id=level.pk, gift=self.gifts[key])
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
        promo.set_campaign_active(actor=self.admin, campaign_id=campaign.pk, active=True)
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

    def _phone(self, name: str) -> str:
        if name == data.JASUR:
            return data.JASUR_PHONE
        index = next(i for i, row in enumerate(data.USTAS) if row.name == name)
        return f"+99891{2_340_000 + index * 11_173}"

    def _register(self, row: data.UstaRow) -> None:
        first_name, last_name = row.name.split()
        usta = crm.create_usta(
            phone=self._phone(row.name),
            first_name=first_name,
            last_name=last_name,
            region=row.region,
            district="",
            experience_years=row.experience,
            specialties=["profnastil"],
        )
        promo.grant_new_usta_spins(usta.pk)
        self.ustas[row.name] = usta

    # --- Zakaz va cashback ----------------------------------------------------------------

    def _client(self, name: str, number: int) -> tuple[str, str]:
        """Har ustaning uchta doimiy mijozi bor."""
        index = next(i for i, row in enumerate(data.USTAS) if row.name == name)
        number %= 3
        client = data.CLIENT_NAMES[(index * 3 + number) % len(data.CLIENT_NAMES)]
        return client, f"+99893{4_410_000 + index * 1000 + number}"

    def order(
        self,
        usta: str | None,
        client: tuple[str, str],
        amount: int,
        *,
        category: str = "profnastil",
        completed: datetime | None = None,
        released: datetime | None = None,
        created: datetime | None = None,
        status: str = "completed",
        paid: int = 100,
    ) -> None:
        """Zakazni rejaga qo'yadi. `released` berilsa, cashback o'sha paytda ochiladi."""
        if released:
            completed = released - self.hold
        created = created or completed - timedelta(days=2, hours=3)
        order_id = None

        def create():
            nonlocal order_id
            self.documents += 1
            order_id = crm.create_order(
                actor=self.operator,
                client_id=None,
                client_phone=client[1],
                client_name=client[0],
                lead_id=None,
                usta_id=self.ustas[usta].pk if usta else None,
                referral_code=None,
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
            ).pk

        def move(*statuses: str):
            for item in statuses:
                crm.transition_order(actor=self.operator, order_id=order_id, status=item)

        def pay():
            crm.add_payment(
                actor=self.operator,
                order_id=order_id,
                amount=amount * paid // 100,
                method="transfer" if amount > 20_000_000 else "cash",
                paid_at=None,
            )

        def release():
            accrual = CashbackAccrual.objects.get(order_id=order_id)
            if accrual.status == CashbackAccrual.Status.NEEDS_APPROVAL:
                loyalty.approve_accrual(actor=self.admin, accrual_id=accrual.pk)
            loyalty.release_accrual(accrual.pk)

        self.at(created, create)
        if status == "completed":
            self.at(completed, lambda: move("confirmed", "in_production"))
            self.at(completed, pay)
            self.at(completed, lambda: move("completed"))
            if usta:
                self.sales[month_start(timezone.localdate(completed))] += amount
        elif status != "draft":
            path = {
                "confirmed": ["confirmed"],
                "in_production": ["confirmed", "in_production"],
                "cancelled": ["confirmed", "cancelled"],
            }[status]
            self.at(created + timedelta(hours=1), lambda: move(*path))
            if paid:
                self.at(created + timedelta(hours=2), pay)
        if released:
            self.at(released, release)

    def _level_at(self, ball: int):
        return [level for level in self.levels if level.min_ball <= ball][-1]

    # --- Ustalar tarixi -------------------------------------------------------------------

    def _history(self, index: int, row: data.UstaRow) -> None:
        """Zakazlarni shunday bo'ladiki, ball, oylik ball va balans jadvaldagidek chiqadi."""
        releases = self._releases(index, row)
        for number, (moment, amount) in enumerate(releases):
            category = data.CATEGORIES[(index + number) % len(data.CATEGORIES)]
            client = self._client(row.name, number)
            self.order(row.name, client, amount, category=category, released=moment)
        incomes = self._incomes(releases)
        self._spending(row, incomes)

    def _releases(self, index: int, row: data.UstaRow) -> list[tuple[datetime, int]]:
        past = self._split((row.ball - row.month_ball) * SOM_PER_BALL, index)
        start = self._registered(row.months_ago, index) + self.hold + 3 * DAY
        end = day_start(self.month)
        releases = [
            # Daraja: oxirgi oylarda zakaz ko'proq, savdo o'sib boradi
            (self._between(start, end, ((number + 0.5) / len(past)) ** 0.6), amount)
            for number, amount in enumerate(past)
        ]
        before, today = self._month_windows()
        earlier = (row.month_ball - row.today_ball) * SOM_PER_BALL
        count = max(row.month_orders - bool(row.today_ball), 1)
        releases += [
            (self._between(*before, (number + 0.3 + index * 0.02) / count), amount)
            for number, amount in enumerate(self._share(earlier, count))
        ]
        if row.today_ball:
            moment = self._between(*today, 0.3 + index * 0.02)
            releases.append((moment, row.today_ball * SOM_PER_BALL))
        return sorted(releases)

    def _split(self, total: int, seed: int) -> list[int]:
        """Summani tasdiq limitidan oshmaydigan zakazlarga bo'ladi."""
        amounts, done = [], 0
        while done < total:
            rate = self._level_at(done // SOM_PER_BALL).rate_bps
            size = CHUNK_COINS * 10_000 // rate * (10 - (seed + len(amounts)) % 4) // 10
            amount = min(size // 100_000 * 100_000, total - done)
            amounts.append(amount)
            done += amount
        return amounts

    @staticmethod
    def _share(total: int, count: int) -> list[int]:
        """Teng bo'lmagan, lekin yig'indisi aniq bo'laklar."""
        weights = [4 + number * 3 % 5 for number in range(count)]
        amounts = [total * weight // sum(weights) // 100_000 * 100_000 for weight in weights]
        # Ball har zakazda pastga yaxlitlanadi, 100 000 so'mga karrali summada esa yo'qolmaydi
        amounts[-1] += total - sum(amounts)
        return amounts

    def _incomes(self, releases: list[tuple[datetime, int]]) -> list[tuple[datetime, int]]:
        """Har zakaz bergan coin: foiz zakaz bajarilgan paytdagi bosqichdan olinadi."""
        return [
            (
                moment,
                coins_for(
                    amount,
                    self._level_at(
                        sum(a for m, a in releases if m < moment - self.hold) // SOM_PER_BALL
                    ).rate_bps,
                ),
            )
            for moment, amount in releases
        ]

    def _spending(self, row: data.UstaRow, incomes: list[tuple[datetime, int]]) -> None:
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
            self.at(
                self._registered(row.months_ago) + timedelta(days=9),
                lambda: loyalty.adjust_coins(
                    actor=self.admin,
                    usta_id=self.ustas[row.name].pk,
                    amount=opening,
                    reason="Eski daftardagi qoldiq",
                    key="demo-opening",
                ),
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
        me = data.JASUR
        registered = self._registered(9, 3)
        start, end = registered + self.hold + 3 * DAY, day_start(self.month)
        aliyevlar = ("Aliyevlar", "+998935550101")
        first = self._between(start, end, 0.05)
        # Ikkinchisi birinchisi ochilguncha bajarilgan: ikkalasi ham Bronza foizida
        self.order(me, aliyevlar, 40_000_000, released=first)
        self.order(me, ("Qurilish MCHJ", "+998935550102"), 42_000_000, released=first + 3 * DAY)
        self.buy(me, "vacuum", first + 4 * DAY)
        third = self._between(start, end, 0.4)
        self.order(me, aliyevlar, 8_400_000, category="gibka", released=third)
        self.buy(me, "kettle", third + DAY)

        self.at(end - timedelta(days=19, hours=5), self._jasur_spin)
        self.order(me, ("Rahim", "+998935550103"), 6_600_000, released=end - 12.6 * DAY)
        self.order(me, ("Shavkat", "+998935550104"), 12_000_000, released=end - 5.5 * DAY)

        before, today = self._month_windows()
        jahongir, dilshod = self._between(*before, 0.4), self._between(*before, 0.6)
        kamola = self._between(*today, 0.4)
        clients = [
            ("Malika", "+998912223344", "stellaj", "Boshqa joydan oldi", self.ago(21)),
            ("Jahongir", "+998998765432", "rezka", "Metall listlar", jahongir - 11 * DAY),
            ("Dilshod", "+998933214567", "profnastil", "Panjara", dilshod - 10 * DAY),
            ("Kamola", "+998909876543", "profnastil", "Garaj tomi", kamola - 10 * DAY),
            ("Olim", "+998944443322", "profnastil", "Hovli tomi", self.ago(10)),
            ("Nodira", "+998901112244", "stellaj", "Ombor uchun 6 ta stellaj", self.ago(3)),
            ("Aziz", "+998935556677", "profnastil", "Tom uchun, 180 m²", self.ago(2, hours=4)),
            ("Sardor", "+998977778899", "gibka", "Devor burchaklari", self.ago(1)),
        ]
        for name, phone, category, note, moment in clients:
            self.lead(me, name, phone, category, note, moment)
        self.lead_status(me, "Malika", "lost", self.ago(18))
        self.lead_status(me, "Nodira", "contacted", self.ago(2))

        self.order(me, clients[1][:2], 27_000_000, category="rezka", released=jahongir)
        self.buy(me, "drill", self._between(*before, 0.5))
        self.order(me, clients[2][:2], 21_000_000, released=dilshod)
        self.at(
            self._between(*before, 0.75),
            lambda: promo.redeem(usta_id=self.ustas[me].pk, code="IRONEX50"),
        )
        self.buy(me, "kettle", self._between(*before, 0.85), status="ready", code="482916")
        self.order(me, clients[3][:2], 19_000_000, released=kamola)
        self.order(me, clients[4][:2], 24_000_000, completed=self.ago(5))
        self.order(
            me,
            clients[6][:2],
            32_000_000,
            created=self.ago(1, hours=2),
            status="in_production",
            paid=40,
        )
        self.at(
            self.ago(1),
            lambda: promo.grant_spins(self.ustas[me].pk, 1, SpinGrant.Reason.PROMO),
        )
        self.at(self.ago(3), lambda: self._message(me, "leaderboard.progress", read=True))
        self.at(self.ago(2), lambda: self._message(me, "cashback.pending"))
        self.at(self.ago(1), lambda: self._message(me, "gift.ready"))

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
            "cashback.pending": (
                "Cashback kutilmoqda",
                "Olimning zakazi bajarildi: 600 000 coin 7 kundan keyin ochiladi.",
            ),
            "leaderboard.progress": (
                "3-o'ringacha 400 ball qoldi",
                "Oy oxirigacha yana bitta zakaz yetadi.",
            ),
        }[template]
        Notification.objects.create(
            user=self.ustas[usta].user,
            channel=Notification.Channel.APP,
            template=template,
            status=Notification.Status.SENT,
            title=title,
            text=text,
            read_at=timezone.now() if read else None,
        )

    # --- Mijozlar va navbatlar ------------------------------------------------------------

    def lead(self, usta, name, phone, category, note, moment, source=Lead.Source.USTA_FORM):
        def create():
            lead = crm.create_lead(
                usta=self.ustas[usta],
                phone=phone,
                full_name=name,
                note=note,
                category_id=self.categories[category],
            )
            Lead.objects.filter(pk=lead.pk).update(source=source)

        self.at(moment, create)

    def lead_status(self, usta: str, client: str, status: str, moment: datetime) -> None:
        def change():
            lead = Lead.objects.get(usta=self.ustas[usta], client__full_name=client)
            crm.update_lead(actor=self.operator, lead_id=lead.pk, changes={"status": status})

        self.at(moment, change)

    def _queues(self) -> None:
        """Admin panelda ish kutayotgan yozuvlar."""
        gulnora, bahrom = ("Gulnora", "+998905511200"), ("Bahrom", "+998905520571")
        zafar, shahnoza = ("Zafar", "+998905529942"), ("Shahnoza", "+998905539313")
        ravshan, umida = ("Ravshan", "+998905548684"), ("Umida", "+998905558055")
        referral = Lead.Source.REFERRAL
        bekzod, anvar, rustam, diyor, timur = (
            next(row.name for row in data.USTAS if row.name.startswith(name))
            for name in ("Bekzod", "Anvar", "Rustam", "Diyor", "Timur")
        )
        self.lead(bekzod, *gulnora, "profnastil", "", self.ago(9))
        self.lead(anvar, *bahrom, "gibka", "", self.ago(8), referral)
        self.lead(diyor, *shahnoza, "stellaj", "", self.ago(7))
        self.lead(rustam, *zafar, "profnastil", "Angar uchun", self.ago(4))
        self.lead_status(rustam, "Zafar", "contacted", self.ago(3))
        self.lead(bekzod, *umida, "profnastil", "", self.ago(3), referral)
        self.lead(timur, *ravshan, "rezka", "Darvoza uchun", self.ago(0, hours=5))

        # Kunlik limit bir kunda bajarilgan ikki zakazdan oshadi
        same_day = day_start(self.today - 2 * DAY) + timedelta(hours=11)

        # Cashback kutilmoqda: 1-6 kun oldin bajarilgan
        for number, row in enumerate(data.USTAS):
            if row.pending_amount and row.name != data.JASUR:
                client, category = self._client(row.name, number), "profnastil"
                completed = self.ago(1 + number % 6)
                if row.name == diyor:
                    client, category = shahnoza, "stellaj"
                elif row.name == anvar:
                    completed = same_day
                amount = row.pending_amount
                self.order(row.name, client, amount, category=category, completed=completed)

        # Admin tasdig'i: limitdan katta, kunlik yig'indi, usta va mijoz telefoni bir xil
        murod = "Murod Hakimov"
        self.order(bekzod, gulnora, 31_000_000, completed=self.ago(1))
        self.order(
            anvar, bahrom, 29_000_000, category="gibka", completed=same_day + timedelta(hours=1)
        )
        self.order(murod, ("Murod", self._phone(murod)), 3_200_000, completed=self.ago(4))

        created = self.ago(1, hours=6)
        self.order(bekzod, umida, 27_500_000, created=created, status="in_production", paid=50)
        for number, (name, category, amount, status, paid, days) in enumerate(data.OPEN_ORDERS):
            self.order(
                name,
                self._client(name, number),
                amount,
                category=category,
                created=self.ago(days, hours=3),
                status=status,
                paid=paid,
            )

        self.at(self.ago(1, hours=4), lambda: self._request_level_gift(diyor, "workwear"))
        self.at(self.ago(2, hours=1), lambda: self._request_level_gift(timur, "screwdriver"))
        self.at(
            self.ago(4),
            lambda: crm.block_usta(
                actor=self.admin,
                usta=self.ustas[data.BLOCKED],
                blocked=True,
                reason="Boshqa ustaning mijozini o'ziniki deb yozdirgan",
            ),
        )
        for number, row in enumerate(data.APPLICATIONS):
            moment = self.ago(0, minutes=row[-1])
            self.at(moment, lambda n=number, r=row: self._application(n, *r))

    def _request_level_gift(self, usta: str, gift: str) -> None:
        claim = GiftClaim.objects.get(usta=self.ustas[usta], gift=self.gifts[gift])
        rewards.request_gift(usta_id=claim.usta_id, claim_id=claim.pk)

    def _application(self, number, first, last, phone, region, experience, verification, _):
        by_telegram = verification != Application.Verification.NONE
        mismatch = verification == Application.Verification.PHONE_MISMATCH
        Application.objects.create(
            first_name=first,
            last_name=last,
            phone=phone,
            region=region,
            experience_years=experience,
            channel="telegram" if by_telegram else "phone",
            verification=verification,
            # Mavjud bo'lmagan ID: haqiqiy odamga xabar ketmasin
            telegram_id=9_000_000_000_000 + number if by_telegram else None,
            telegram_phone=(data.MISMATCH_PHONE if mismatch else phone) if by_telegram else "",
            status=Application.Status.NEW,
            consent_at=timezone.now(),
        )

    def _direct_sales(self) -> None:
        """Ustasiz zakazlar oylik savdoni jadvaldagi summagacha to'ldiradi."""
        month = self.month
        for target in reversed(data.MONTHLY_SALES):
            month = previous_month(month)
            rest = target - self.sales[month]
            for number, share in enumerate((40, 60, 100)):  # har biri qolganidan
                amount = rest * share // 100 // 100_000 * 100_000
                rest -= amount
                if amount > 0:
                    name = data.CLIENT_NAMES[(month.month + number) % 16]
                    phone = f"+99895{month:%y%m}{number:03d}"
                    moment = day_start(month) + timedelta(days=5 + number * 9, hours=12)
                    category = data.CATEGORIES[(month.month + number) % 5]
                    self.order(None, (name, phone), amount, category=category, completed=moment)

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
        OutboxEvent.objects.filter(type="leaderboard.closed").delete()
