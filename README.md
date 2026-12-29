# IRONEX Cashback

Ustalar uchun mukofot tizimi: coinni korxona admini beradi, usta uni sovg'aga almashtiradi. Dizayn hujjatlari: [docs/README.md](docs/README.md).

## Ishga tushirish

Docker Desktop yoniq bo'lsa, shu papkada bitta buyruq yetarli:

```
docker compose up
```

Birinchi marta paketlar yuklanadi, bu bir necha daqiqa oladi. Baza migratsiyasi va boshlang'ich ma'lumot o'zi bajariladi.

| Manzil | Nima |
|---|---|
| http://localhost | Sayt |
| http://localhost/api/v1/docs | API hujjati |
| http://localhost/django-admin/ | Bazani ko'rish, faqat o'qish uchun |

Bo'sh bazaga namuna ma'lumot o'zi yoziladi: 22 usta, bir yillik zakazlar, arizalar, sovg'alar, promokodlar. Kirish uchun:

| Kim | Telefon | Parol |
|---|---|---|
| Admin | `+998900000000` | `ironex-admin` |
| Operator | `+998900000002` | `ironex-admin` |
| Usta (Jasur Karimov) | `+998901234567` | `ironex-usta` |

Parol bilan `/kirish/xodim` sahifasidan kiriladi. Parol faqat namunadagi ustalarda bor. Haqiqiy usta parolsiz, telefoniga keladigan kod bilan kiradi.

Namuna kerak bo'lmasa, birinchi ishga tushirishdan oldin `.env` ga `DEMO_DATA=False` yoziladi. Namuna faqat usta va zakaz yo'q bazaga yoziladi. Bazani o'chirib, namunani yangidan olish (lokal ma'lumotning hammasi o'chadi):

```
docker compose down -v
docker compose up
```

80-port band bo'lsa, `.env.example` ni `.env` nomi bilan nusxalab, `APP_PORT` ni o'zgartiring.

Shu tarmoqdagi telefon yoki boshqa kompyuterdan `http://<kompyuter IP si>` orqali ochiladi, port yozilmaydi. Buning uchun IP `.env` dagi `ALLOWED_HOSTS` ga qo'shiladi va `docker compose up -d` bajariladi. IP o'zgarsa, `.env` da ham yangilanadi.

## Internetdan ochish (ngrok)

`.env` da `ALLOWED_HOSTS` ga ngrok manzili, `CSRF_TRUSTED_ORIGINS` ga shu manzil `https://` bilan yoziladi. Keyin `docker compose up -d` va `ngrok http 8080`. Havolani bilgan har kim saytni ochadi, shuning uchun avval admin parolini almashtiring.

## Usta kirishi: SMS va Telegram

Kod avval SMS bilan yuboriladi. SMS ketmasa yoki 2 daqiqada kelmasa, sayt Telegram botni ochadi: usta kontaktini yuboradi va kodni shu yerdan oladi. Ikkalasi ham `.env` da sozlanadi. Hech biri sozlanmagan bo'lsa, lokal muhitda kod saytning o'zida ko'rinadi.

**SMS.** Uni SIM kartali Android telefondagi OTP Sender ilovasi yuboradi.

1. Kalit yarating: `docker compose exec api python -c "import secrets; print(secrets.token_urlsafe(32))"`
2. Uni `.env` ga yozing: `GATEWAY_KEY=...`
3. `docker compose up -d` ni qayta bajaring.
4. OTP Sender ga sayt manzilini va shu kalitni kiriting. Telefon sayt manzilini ocha olishi kerak, `localhost` unga ko'rinmaydi. Haqiqiy raqamlar bilan faqat HTTPS manzil ishlating.
5. Tekshirish: `/api/v1/health` da `gateway_online` `true` bo'ladi.

**Telegram.** @BotFather bergan tokenni `.env` ga `TELEGRAM_BOT_TOKEN=...` deb yozing va `docker compose up -d` ni bajaring. Bot nomini sayt o'zi biladi. Bitta token bir vaqtda faqat bitta joyda ishlaydi: demo va lokal muhitga alohida bot oching.

Kalit va tokenni hech kimga yubormang va git ga qo'shmang.

Internetdagi demo (`compose.demo.yaml`) uchun shu ikki qator `.env.demo` ga yoziladi. U yerda telefon saytning umumiy parolisiz, faqat o'z kaliti bilan ulanadi.

## Servislar

| Servis | Vazifasi |
|---|---|
| `proxy` | Caddy: `/api` va `/gateway` ni Django ga, qolganini Next.js ga yo'naltiradi |
| `web` | Next.js: ochiq sahifalar, usta kabineti, adminka |
| `api` | Django va Django Ninja |
| `worker`, `beat` | Celery: fon vazifalari va jadval |
| `bot` | Telegram bot: SMS kelmasa, kirish kodini beradi. Token bo'lmasa, kutib turadi |
| `migrate` | Bir marta ishlab to'xtaydi: migratsiya, boshlang'ich va namuna ma'lumot |
| `db`, `redis` | PostgreSQL 18, Redis 8 |

Kod o'zgarsa `api` va `web` o'zi yangilanadi. `worker`, `beat` va `bot` uchun: `docker compose restart worker beat bot`.

## Papkalar

```
backend/
  bot/             Telegram bot
  config/          sozlamalar, API yig'ilishi, Celery
  modules/
    core/          umumiy asos: model, xato, telefon, sozlama
    identity/      foydalanuvchi, rol, kirish
    applications/  usta arizalari (Invoice)
    crm/           usta, saytdan kelgan so'rov, zakaz
    catalog/       mahsulot, media
    loyalty/       coin berish, hamyon, bosqich rangi
    rewards/       sovg'alar
    promo/         promokod, ruletka
    leaderboard/   reyting
    notifications/ outbox, xabarlar, SMS navbati va OTP Sender manzillari
    audit/         jurnal
    backoffice/    bosh panel, statistika, umumiy sozlamalar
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
- **Coin:** faqat `loyalty.services.post_coins` orqali o'zgaradi. Ustaga coin `loyalty.services.grant_coins` bilan beriladi: admin qo'lda yoki to'langan va bajarilgan zakaz uchun (`crm.services._sync_coins`).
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
docker compose up --build -V --remove-orphans           yangi kod olingandan keyin
docker compose down                                     to'xtatish, ma'lumot saqlanadi
```

## Serverga chiqarish

`main` ga push qilinsa, GitHub Actions (`.github/workflows/ci-cd.yml`) tizimni ko'tarib, testlarni o'tkazadi. Hammasi o'tsa, `infra/deploy.sh` serverda shu commit ni chiqaradi. Test yiqilsa, serverga tegilmaydi. Boshqa branch larda faqat test ishlaydi.

- `.env` va baza volume lariga tegilmaydi. Har deploy oldidan baza nusxasi `/root/ironex-db-backups` ga yoziladi.
- Kodni serverda qo'lda o'zgartirmang: deploy to'xtab qoladi.
- GitHub dagi `DEPLOY_SSH_KEY` secret serverda faqat `infra/deploy.sh` ni ishga tushira oladi.

## Hozircha yo'q

Bu lokal ishlab chiqish muhiti, internetga shu holatda chiqarilmaydi. Keyingi bosqichlarda qo'shiladi:

- Server sozlamasi: HTTPS, gunicorn, Next.js build, S3 fayl ombori.
- Mahsulot katalogini boshqarish. Zakaz hozircha mahsulot turi bilan yuritiladi.
