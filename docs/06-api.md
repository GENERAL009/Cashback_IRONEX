# 6. API

Asosiy manzil: `/api/v1`. Format: JSON. To'liq sxema koddan avtomatik chiqadi (OpenAPI), bu fayl esa kelishuv uchun.

## 6.1. Umumiy qoidalar

- Kirish: sessiya cookie. O'zgartiruvchi so'rovlarda CSRF sarlavhasi.
- Coin, spin, promokod va sovg'a so'rovlarida `Idempotency-Key` sarlavhasi majburiy. Bir xil kalit bilan qayta yuborilgan so'rov eski natijani qaytaradi.
- Ro'yxatlar kursor bilan sahifalanadi: `?cursor=...&limit=20`.
- Pul butun son (so'm), foiz bazis punktda (`rate_bps: 250`).

Xato ko'rinishi:

```json
{
  "error": {
    "code": "promo_limit_reached",
    "message": "Bu promokod ishlatib bo'lingan",
    "fields": {}
  }
}
```

| HTTP | Qachon |
|---|---|
| 400 | So'rov noto'g'ri tuzilgan |
| 401 / 403 | Kirilmagan / ruxsat yo'q |
| 404 | Yo'q yoki boshqa ustaga tegishli |
| 409 | Holat mos emas, masalan spin qolmagan |
| 422 | Maydon qiymati noto'g'ri |
| 429 | Juda ko'p urinish |

## 6.2. Ochiq

| Metod | Manzil | Vazifa |
|---|---|---|
| POST | `/public/applications` | Ariza. `channel`: `telegram` yoki `phone` |
| GET | `/public/applications/{status_token}` | Ariza holati |
| POST | `/auth/otp/request` | Kirish kodi so'rash |
| POST | `/auth/otp/verify` | Kodni tekshirish, sessiya ochish |
| POST | `/auth/staff/login` | Xodim: parol va TOTP |
| POST | `/auth/logout` | Chiqish |
| POST | `/telegram/webhook` | Bot xabarlari, bot jarayoniga boradi |

Misol:

```http
POST /api/v1/public/applications

{
  "first_name": "Jasur",
  "last_name": "Karimov",
  "phone": "+998901234567",
  "region": "Toshkent viloyati",
  "district": "Zangiota",
  "experience_years": 6,
  "specialties": ["profnastil", "tom"],
  "consent": true,
  "channel": "telegram"
}
```

```json
{
  "status": "awaiting_telegram",
  "status_token": "p7Qk...",
  "telegram_url": "https://t.me/<bot>?start=Zx81...",
  "expires_at": "2027-01-10T09:30:00Z"
}
```

Telefon tizimda bor bo'lsa ham javob shu shaklda qaytadi (telefon yo'li uchun `status: "new"`), farqi bilinmaydi.

## 6.3. Usta

| Metod | Manzil | Vazifa |
|---|---|---|
| GET | `/usta/me` | Profil, balans, ball, bosqich, keyingi bosqich |
| PATCH | `/usta/me` | Profil va xabar sozlamalari |
| POST | `/usta/me/telegram-link` | Telegramni ulash havolasi |
| GET, POST | `/usta/leads` | Mijozlarim, yangi mijoz |
| GET | `/usta/cashbacks` | Kutilayotgan va ochilgan cashbacklar |
| GET | `/usta/wallet/entries` | Coin tarixi |
| GET | `/usta/levels` | Bosqichlar va sovg'alari |
| GET | `/usta/gifts` | Coin do'koni |
| GET | `/usta/gift-claims` | Sovg'alarim |
| POST | `/usta/gifts/{id}/buy` | Coin evaziga olish |
| POST | `/usta/gift-claims/{id}/request` | Ochilgan sovg'ani so'rash |
| POST | `/usta/promocodes/redeem` | Promokod kiritish |
| GET | `/usta/roulette` | Sektorlar, ehtimollar, qolgan spin |
| POST | `/usta/roulette/spin` | Aylantirish |
| GET | `/usta/leaderboard?period=2027-01` | Birinchi 20 va o'z o'rni |

`GET /usta/me` javobi:

```json
{
  "name": "Jasur Karimov",
  "referral_code": "JASUR-4821",
  "coin_balance": 1250000,
  "coin_pending": 600000,
  "ball": 17600,
  "level": { "name": "Kumush", "rate_bps": 250 },
  "next_level": { "name": "Oltin", "rate_bps": 300, "min_ball": 20000, "remaining": 2400 },
  "spins_available": 1
}
```

## 6.4. Operator va Admin

| Metod | Manzil | Kim |
|---|---|---|
| GET | `/staff/dashboard` | O, A |
| GET | `/staff/applications?status=new&verification=telegram_ok` | O, A |
| POST | `/staff/applications/{id}/claim` | O, A |
| POST | `/staff/applications/{id}/no-answer` | O, A |
| POST | `/staff/applications/{id}/approve` | O, A |
| POST | `/staff/applications/{id}/reject` | O, A |
| GET | `/staff/ustas`, `/staff/ustas/{id}` | O, A |
| POST | `/staff/ustas/{id}/block` | A |
| POST | `/staff/ustas/{id}/coin-adjustments` | A |
| GET, PATCH | `/staff/leads`, `/staff/leads/{id}` | O, A |
| POST | `/staff/clients/{id}/reassign` | A |
| GET, POST | `/staff/orders` | O, A |
| PATCH | `/staff/orders/{id}` | O, A |
| POST | `/staff/orders/{id}/payments` | O, A |
| POST | `/staff/orders/{id}/transition` | O, A |
| POST | `/staff/orders/{id}/returns` | O so'raydi, A |
| POST | `/staff/returns/{id}/approve` | A |
| GET | `/staff/cashbacks?status=needs_approval` | O ko'radi, A |
| POST | `/staff/cashbacks/{id}/approve`, `/reject` | A |
| GET | `/staff/gift-claims` | O, A |
| POST | `/staff/gift-claims/{id}/approve`, `/reject`, `/ready`, `/cancel` | O, A |
| POST | `/staff/gift-claims/{id}/deliver` (topshirish kodi bilan) | O, A |

## 6.5. Sozlamalar (o'zgartirish faqat Admin)

| Metod | Manzil | Vazifa |
|---|---|---|
| GET, POST, PATCH | `/staff/levels` | Bosqichlar va ularning sovg'alari |
| GET, PUT | `/staff/cashback-rates` | Bosqich va mahsulot turi bo'yicha foizlar |
| POST | `/staff/cashback-rates/preview` | O'zgarish ta'sirini oldindan ko'rish |
| GET, POST, PATCH | `/staff/gifts` | Sovg'alar va ombor |
| GET, POST, PATCH | `/staff/promocodes` | Promokodlar |
| GET, POST | `/staff/roulette/campaigns` | Har o'zgarish yangi versiya yaratadi |
| POST | `/staff/roulette/campaigns/{id}/activate` | Tekshirib yoqish |
| GET, PATCH | `/staff/settings` | Limitlar va muddatlar |
| GET, POST, PATCH | `/staff/users` | Xodimlar (ko'rish ham faqat Admin) |
| GET | `/staff/audit-log` | Jurnal (faqat Admin) |

## 6.6. Ichki voqealar (outbox)

| Voqea | Nima bo'ladi |
|---|---|
| `application.approved`, `application.rejected` | Ustaga xabar |
| `lead.created` | Operatorlar guruhiga Telegram xabari |
| `cashback.pending`, `cashback.available`, `cashback.reversed` | Ustaga xabar |
| `level.reached` | Tabrik va sovg'a haqida xabar |
| `gift.ready`, `gift.delivered` | Topshirish kodi, yakuniy xabar |
| `leaderboard.overtaken` | Raqobat xabari, limit bilan |

Har bir voqeada `id`, `type`, `occurred_at`, `payload` bo'ladi. Telefon raqam `payload` ga yozilmaydi, faqat ID.
