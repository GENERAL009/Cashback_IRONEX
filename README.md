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

Lokal admin: telefon `+998900000000`, parol `ironex-admin`.

Port band bo'lsa yoki Telegram token qo'shmoqchi bo'lsangiz, `.env.example` ni `.env` nomi bilan nusxalab o'zgartiring.

## Servislar

| Servis | Vazifasi |
|---|---|
| `proxy` | Caddy: `/api` ni Django ga, qolganini Next.js ga yo'naltiradi |
| `web` | Next.js: ochiq sahifalar, usta kabineti, adminka |
| `api` | Django va Django Ninja |
| `worker`, `beat` | Celery: fon vazifalari va jadval |
| `bot` | Telegram bot. Token bo'lmasa kutib turadi |
| `migrate` | Bir marta ishlab to'xtaydi: migratsiya va boshlang'ich ma'lumot |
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
- **Coin:** faqat `loyalty.services.post_coins` orqali o'zgaradi.
- **Xabar:** asosiy tranzaksiya ichida `notifications.services.publish`, qayta ishlovchi funksiya `@on_event` bilan yoziladi.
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

## Hozircha yo'q

Bu lokal ishlab chiqish skeleti, internetga shu holatda chiqarilmaydi. Server uchun sozlama (HTTPS, gunicorn, Next.js build), TOTP, SMS kod, kirish urinishlari limiti va S3 fayl ombori keyingi bosqichlarda qo'shiladi. Sahifalar bo'sh va kirish tekshiruvisiz ochiladi, lekin ma'lumot beradigan API rol bo'yicha himoyalangan.
