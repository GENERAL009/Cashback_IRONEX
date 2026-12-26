# IRONEX Cashback

Ustalar uchun cashback tizimi. Dizayn hujjatlari: [docs/README.md](docs/README.md).

## Ishga tushirish

Docker Desktop yoniq bo'lsa, shu papkada bitta buyruq yetarli:

```
docker compose up
```

Birinchi marta paketlar yuklanadi, bu bir necha daqiqa oladi. Baza migratsiyasi va boshlang'ich ma'lumot o'zi bajariladi.

| Manzil | Nima |
|---|---|
| http://localhost:8080 | Sayt |
| http://localhost:8080/api/v1/docs | API hujjati |
| http://localhost:8080/django-admin/ | Bazani ko'rish, faqat o'qish uchun |

Bo'sh bazaga namuna ma'lumot o'zi yoziladi: 22 usta, bir yillik zakazlar, arizalar, sovg'alar, promokodlar. Kirish uchun:

| Kim | Telefon | Parol yoki kod |
|---|---|---|
| Admin | `+998900000000` | `ironex-admin` |
| Operator | `+998900000002` | `ironex-admin` |
| Usta (Jasur Karimov) | `+998901234567` | Telefon raqam bilan kiriladi, kod sahifaning o'zida ko'rinadi |

Haqiqiy usta Telegram orqali kiradi ([pastda](#telegram-bot)), SMS kerak emas. Lokal muhitda kod `/auth/otp/request` javobidagi `dev_code` maydonida keladi va worker logiga ham yoziladi. Serverda (`DEBUG=False`) u bo'sh.

Namuna kerak bo'lmasa, birinchi ishga tushirishdan oldin `.env` ga `DEMO_DATA=False` yoziladi. Namuna faqat usta va zakaz yo'q bazaga yoziladi. Bazani o'chirib, namunani yangidan olish (lokal ma'lumotning hammasi o'chadi):

```
docker compose down -v
docker compose up
```

Port band bo'lsa yoki Telegram token qo'shmoqchi bo'lsangiz, `.env.example` ni `.env` nomi bilan nusxalab o'zgartiring.

## Servislar

| Servis | Vazifasi |
|---|---|
| `proxy` | Caddy: `/api` ni Django ga, qolganini Next.js ga yo'naltiradi |
| `web` | Next.js: ochiq sahifalar, usta kabineti, adminka |
| `api` | Django va Django Ninja |
| `worker`, `beat` | Celery: fon vazifalari va jadval |
| `bot` | Telegram bot. Token bo'lmasa kutib turadi |
| `migrate` | Bir marta ishlab to'xtaydi: migratsiya, boshlang'ich va namuna ma'lumot |
| `db`, `redis` | PostgreSQL 18, Redis 8 |

Kod o'zgarsa `api` va `web` o'zi yangilanadi. `worker`, `beat` va `bot` uchun: `docker compose restart worker beat bot`.

## Papkalar

```
backend/
  config/          sozlamalar, API yig'ilishi, Celery
  modules/
    core/          umumiy asos: model, xato, telefon, sozlama
    identity/      foydalanuvchi, rol, kirish
    applications/  usta arizalari (Invoice)
    crm/           usta, mijoz, zakaz
    catalog/       mahsulot, media
    loyalty/       foiz, bosqich, hamyon, ball
    rewards/       sovg'alar
    promo/         promokod, ruletka
    leaderboard/   reyting
    notifications/ outbox va xabarlar
    audit/         jurnal
    backoffice/    bosh panel, statistika, umumiy sozlamalar
  bot/             aiogram
  tests/
frontend/
  app/(public)/    landing, ariza, kirish
  app/(usta)/      /kabinet
  app/(staff)/     /admin
  components/      qayta ishlatiladigan qismlar
  lib/             API klient, menyu ro'yxati
infra/             Caddy sozlamasi
```

## Yangi narsa qo'shish

- **Endpoint:** modulning `api.py` fayliga yoziladi, router `config/api.py` da ulanadi. Ruxsat `auth=staff_only` kabi beriladi (`modules/identity/permissions.py`).
- **Boshqa modulni chaqirish:** faqat uning `services.py` faylidagi funksiya orqali.
- **Qayta yuborilishi mumkin bo'lgan amal:** `core.idempotency.run_once` ichida bajariladi.
- **Ro'yxatni saralash:** `core.ordering` dagi `sort` ga ruxsat etilgan maydonlar beriladi.
- **Enum:** nomi butun loyihada takrorlanmasin (`LeadStatus`, `OrderStatus`), aks holda API sxemasida bir-birini bosib ketadi.
- **Coin:** faqat `loyalty.services.post_coins` orqali o'zgaradi.
- **Xabar:** asosiy tranzaksiya ichida `notifications.services.publish`, qayta ishlovchi funksiya modulning `handlers.py` faylida `@on_event` bilan yoziladi.
- **Sahifa:** `app/` ga papka qo'shiladi, menyuga chiqishi uchun `lib/navigation.ts` ga qator yoziladi.

## Foydali buyruqlar

```
docker compose exec api pytest                          testlar
docker compose exec api lint-imports                    modul chegaralari
docker compose exec api ruff check .                    kod uslubi
docker compose exec api python manage.py makemigrations model o'zgargandan keyin
docker compose exec web npm run typecheck               TypeScript
docker compose exec web npm run api:types               API o'zgarsa, tiplarni yangilash
docker compose up --build -V                            paket qo'shilgandan keyin
docker compose down                                     to'xtatish, ma'lumot saqlanadi
```

## Telegram bot

`.env` dagi `TELEGRAM_BOT_TOKEN` ga BotFather bergan token yoziladi va `docker compose up -d` qayta ishga tushiriladi. Bot nomini tizim o'zi aniqlaydi. Token bo'lmasa, arizalar telefon yo'li bilan qabul qilinadi.

Usta bot orqali kiradi: saytda "Telegram orqali kirish", botda "Raqamni yuborish", keyin "Kabinetga kirish". O'zingiz sinab ko'rish uchun saytda o'z raqamingiz bilan ariza qoldiring, uni botda tasdiqlang va adminkada "Invoice" bo'limida qabul qiling.

Botdagi havola `SITE_URL` dan yasaladi. Lokal muhitda u `http://127.0.0.1:8080`, shuning uchun tugma faqat sayt ishlayotgan kompyuterdagi Telegramda ochiladi. Telegram telefonda bo'lsa, saytda telefon raqam bilan kiring, kod botga keladi. Serverda `SITE_URL` ga saytning https manzili yoziladi.

## Hozircha yo'q

Bu lokal ishlab chiqish muhiti, internetga shu holatda chiqarilmaydi. Keyingi bosqichlarda qo'shiladi:

- SMS provayder: `modules/notifications/channels.py` dagi `send_sms` funksiyasi. Lokal muhitda matn logga chiqadi, serverda (`DEBUG=False`) xato beradi.
- Server sozlamasi: HTTPS, gunicorn, Next.js build, bot uchun webhook, S3 fayl ombori.
- Mahsulot katalogini boshqarish. Zakaz hozircha mahsulot turi bilan yuritiladi.
