# 6. API

Asosiy manzil: `/api/v1`. Format: JSON. To'liq sxema koddan avtomatik chiqadi: `/api/v1/docs`. Maydonlar bo'yicha farq bo'lsa, o'sha sxema to'g'ri.

## 6.1. Umumiy qoidalar

- Kirish: sessiya cookie. O'zgartiruvchi so'rovlarda CSRF sarlavhasi.
- Coin, spin, promokod va sovg'a so'rovlarida `Idempotency-Key` sarlavhasi majburiy. Bir xil kalit bilan qayta yuborilgan so'rov eski natijani qaytaradi. Zakaz va to'lov yaratishda sarlavha ixtiyoriy, lekin tavsiya etiladi.
- Ro'yxatlar: `?limit=20&offset=0`, javob `{"items": [...], "count": 135}`. Bosqich va mahsulot turlari kichik ro'yxat, ular oddiy massiv.
- Saralash: `?ordering=window_coins` yoki `?ordering=-window_coins`. Ruxsat etilgan maydonlar sxemada yozilgan, boshqasi 422 qaytaradi.
- Pul va coin butun son.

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
| 503 | `service_unavailable`: Redis ishlamayapti. Kirish, promokod va topshirish kodi kutadi, ariza, zakaz, coin berish va sovg'a ishlayveradi |

## 6.2. Ochiq

| Metod | Manzil | Vazifa |
|---|---|---|
| POST | `/public/applications` | Ariza |
| GET | `/public/applications/{status_token}` | Ariza holati |
| POST | `/public/applications/{status_token}/media` | Bajarilgan ishdan rasm (5 MB) yoki video (50 MB), 5 tagacha. Shu raqamda oldinroq ochilgan ariza bo'lsa yoki son to'lsa ham javob 204, fayl saqlanmaydi |
| GET | `/public/levels` | Bosqichlar: nomi, chegarasi (`min_coins`), rangi |
| POST | `/public/leads` | 3D konfiguratordan so'rov. Tanlangan narsalar `context` da |
| GET | `/auth/csrf` | CSRF cookie va qiymati |
| GET | `/auth/me` | Kim kirgan va roli |
| POST | `/auth/otp/request` | Usta uchun kirish kodi: `phone` |
| GET | `/auth/otp/{request_id}` | SMS holati, kodning qolgan vaqti, bot kod berganmi |
| POST | `/auth/otp/verify` | `request_id` va `code`. To'g'ri bo'lsa sessiya ochiladi, javob `/auth/me` dagidek |
| POST | `/auth/login` | Xodim uchun: `phone`, `password`, TOTP ulangan bo'lsa `totp_code` |
| POST | `/auth/totp/setup`, `/auth/totp/confirm` | Xodim autentifikatorni ulaydi |
| POST | `/auth/password` | Xodim o'z parolini almashtiradi |
| GET | `/health` | `status` va `gateway_online`: SMS telefon ulanganmi |
| POST | `/auth/logout` | Chiqish |

Misol:

```http
POST /api/v1/public/applications

{
  "first_name": "Jasur",
  "last_name": "Karimov",
  "phone": "+998901234567",
  "experience_years": 6,
  "specialties": ["Profnastil", "Shifer"],
  "age": 34,
  "team_size": 4,
  "monthly_objects": 3,
  "warranty": "Ha",
  "reference_phones": ["+998901110011", "+998901110022"],
  "consent": true
}
```

```json
{
  "status": "new",
  "status_token": "p7Qk..."
}
```

Telefon tizimda bor bo'lsa ham javob shu shaklda qaytadi, farqi bilinmaydi.

Kirish kodi ([3.4](03-oqimlar.md#34-tizimga-kirish)):

```http
POST /api/v1/auth/otp/request

{ "phone": "+998901234567" }
```

```json
{
  "request_id": "0193f0a2-...",
  "sms_status": "queued",
  "expires_in": 180,
  "resend_in": 60,
  "telegram_url": "https://t.me/ironex_bot?start=kirish",
  "telegram_in": 120,
  "dev_code": null
}
```

- `sms_status`: `queued`, `processing`, `sent`, `delivered`, `failed` yoki `expired`. `failed` bo'lsa, sayt kutmasdan Telegramni taklif qiladi.
- `telegram_in`: SMS shuncha soniyada kelmasa, Telegram taklif qilinadi. SMS telefon o'chiq bo'lsa, 0.
- `telegram_url`: bot ulanmagan bo'lsa, `null`.
- `dev_code`: kodning o'zi. Faqat lokal muhitda (`DEBUG=True`) va SMS ham, bot ham sozlanmagan bo'lsa keladi.
- Bot kod bergach `GET /auth/otp/{request_id}` da `telegram_sent` `true` bo'ladi va `expires_in` qaytadan boshlanadi.

Kirish xatolari. Vaqt va urinishlar soni `error` ichida keladi:

| HTTP | `code` | Ma'nosi |
|---|---|---|
| 400 | `invalid_code` | Kod noto'g'ri, `attempts_left` ta urinish qoldi |
| 400 | `code_expired` | Muddati o'tgan, ishlatilgan yoki o'rniga yangisi so'ralgan |
| 400 | `too_many_attempts` | 5 ta xato, yangi kod kerak |
| 429 | `too_many_requests` | Kod so'rash limiti, `retry_after` soniyadan keyin |
| 503 | `gateway_offline` | SMS telefon ham, bot ham ishlamayapti |
| 403 | `application_pending`, `application_rejected` | Kod to'g'ri, lekin ariza hali ko'rilmagan yoki rad etilgan |
| 403 | `not_registered` | Kod to'g'ri, lekin bu raqamdan ariza yo'q |
| 403 | `blocked` | Usta bloklangan |
| 403 | `password_required` | Xodim raqami, u parol bilan kiradi |
| 401 | `invalid_credentials` | Xodim: telefon yoki parol noto'g'ri |
| 401 | `totp_required` | Xodim: autentifikator kodi kerak |

## 6.3. Usta

| Metod | Manzil | Vazifa |
|---|---|---|
| GET | `/usta/me` | Profil, balans, bosqich, keyingi bosqich, qachon tushishi |
| PATCH | `/usta/me` | Profil va xabar sozlamalari |
| GET | `/usta/notifications` | Kabinetdagi xabarlar va `unread_count` |
| POST | `/usta/notifications/read` | Hammasini o'qilgan qilish |
| GET | `/usta/wallet/entries?direction=in` | Coin tarixi: `in` kirim, `out` chiqim |
| GET | `/usta/levels` | Bosqichlar |
| GET | `/usta/gifts` | Coin do'koni |
| GET | `/usta/gift-claims` | Sovg'alarim |
| POST | `/usta/gifts/{id}/buy` | Coin evaziga olish |
| POST | `/usta/gift-claims/{id}/request` | Ochilgan sovg'ani so'rash |
| GET | `/usta/gift-claims/{id}` | Tayyor bo'lsa `pickup_code` va QR matni `qr_payload` |
| POST | `/usta/promocodes/redeem` | Promokod kiritish |
| GET | `/usta/roulette` | Sektorlar, ehtimollar, qolgan spin |
| POST | `/usta/roulette/spin` | Aylantirish |
| GET | `/usta/roulette/history` | Oldingi yutuqlar |
| GET | `/usta/leaderboard?period=2027-01` (`all`: butun davr) | Birinchi 20 va o'z o'rni. `search`, `limit`, `offset` ro'yxatni varaqlaydi |

`GET /usta/me` javobidan:

```json
{
  "name": "Jasur Karimov",
  "coin_balance": 1250000,
  "level": { "name": "Kumush", "color": "#c0c0c0", "min_coins": 1000000 },
  "window_coins": 2140000,
  "window_days": 90,
  "next_level": { "name": "Oltin", "min_coins": 3000000, "remaining": 860000 },
  "level_drop": { "date": "2027-03-16", "level_name": "Bronza", "coins_needed": 325000 },
  "spins_available": 1,
  "features": { "roulette": true, "promocodes": true }
}
```

`window_coins` oxirgi `window_days` kunda admin bergan coin. `level_drop` boshqa coin bo'lmasa qaysi kuni qaysi bosqichga tushishi, `coins_needed` esa shungacha yana qancha olsa tushmasligi. Eng past bosqichda `null`.

`features` da `false` bo'lgan bo'lim kabinetda ko'rsatilmaydi. Shunda ham so'rov kelsa: 409 `roulette_disabled` yoki `promocodes_disabled`.

## 6.4. Operator va Admin

| Metod | Manzil | Kim |
|---|---|---|
| GET | `/staff/dashboard` | O, A |
| GET | `/staff/statistics?date_from=2027-01-01&date_to=2027-01-31` | O, A |
| GET | `/staff/leaderboard?period=2027-01` | O, A |
| POST | `/staff/leaderboard/{period}/award` | A |
| GET | `/staff/applications/{id}` (oldingi arizalari bilan) | O, A |
| POST | `/staff/applications/{id}/release` | O, A |
| GET | `/staff/applications?status=new&phone_confirmed=false` | O, A |
| POST | `/staff/applications/{id}/claim` | O, A |
| POST | `/staff/applications/{id}/no-answer` | O, A |
| POST | `/staff/applications/{id}/approve` (`phone_confirmed` bilan; arizada hudud bo'lmasa `region` shart, aks holda 409 `region_required`) | O, A |
| POST | `/staff/applications/{id}/reject` | O, A |
| GET | `/staff/ustas`, `/staff/ustas/{id}` | O, A |
| PATCH | `/staff/ustas/{id}` (profil) | A |
| GET | `/staff/ustas/{id}/wallet-entries` | O, A |
| POST | `/staff/ustas/{id}/block`, `/unblock` | A |
| POST | `/staff/ustas/{id}/coin-grants` | A |
| GET | `/staff/coin-grants` | O, A |
| GET, PATCH | `/staff/leads`, `/staff/leads/{id}` (saytdan so'rovlar) | O, A |
| GET, POST | `/staff/orders` | O, A |
| GET, PATCH | `/staff/orders/{id}` | O, A |
| POST | `/staff/orders/{id}/payments` | O, A |
| POST | `/staff/orders/{id}/transition` | O, A |
| POST | `/staff/orders/{id}/returns` (so'rov) | O, A |
| GET | `/staff/returns` | O, A |
| POST | `/staff/returns/{id}/approve`, `/reject` | A |
| GET | `/staff/gift-claims?status=open` (so'ralgan, tasdiqlangan va tayyorlari birga) | O, A |
| POST | `/staff/gift-claims/{id}/approve`, `/reject`, `/ready`, `/cancel` | O, A |
| POST | `/staff/gift-claims/{id}/deliver` (topshirish kodi bilan) | O, A |

Zakaz yaratishda mijoz uch yo'ldan biri bilan beriladi: `lead_id`, `client_id` yoki `client_phone` va `client_name`.

Coin berish, `Idempotency-Key` majburiy:

```http
POST /api/v1/staff/ustas/{id}/coin-grants

{
  "amount": 600000,
  "reason": "Yanvar oyidagi ishlari uchun"
}
```

`amount` manfiy bo'lishi mumkin, bu tuzatish. Balans yetmasa, 409 `insufficient_coins` va hech narsa yozilmaydi.

`GET /staff/coin-grants` filtrlari: `usta_id`, `search`, `date_from`, `date_to`. Saralash: `created_at`, `amount`.

## 6.5. Sozlamalar (o'zgartirish faqat Admin)

| Metod | Manzil | Vazifa |
|---|---|---|
| GET, POST, PATCH | `/staff/levels` | Bosqichlar: nom, rang, `min_coins`, faollik |
| PUT | `/staff/levels` | Chegaralar jadvali `{levels: [{id, min_coins}]}`. Xato bo'lsa hech narsa saqlanmaydi |
| GET, POST, PATCH, DELETE | `/staff/gifts` | Sovg'alar va ombor. So'rovi yoki ruletka sektori bor sovg'a o'chmaydi: 409 `gift_in_use` |
| GET, POST, PATCH | `/staff/promocodes` | Promokodlar |
| GET, POST | `/staff/roulette/campaigns` | Har o'zgarish yangi versiya yaratadi, javobda 1 spin narxi `expected_cost` |
| POST | `/staff/roulette/campaigns/{id}/activate` | Qaysi versiya aylanishini tanlash |
| GET, POST, PATCH | `/staff/categories` | Mahsulot turlari |
| PUT | `/staff/categories` | Nom va foizlar jadvali `{categories: [{id, name, cashback_bps}]}`, 250 = 2,5%. Xato bo'lsa hech narsa saqlanmaydi |
| POST | `/staff/media` (multipart, `file`) | Rasm yuklash, O va A. `id` sovg'aning `image_id` siga beriladi |
| GET, PATCH | `/staff/settings` | Limitlar, muddatlar, `level_window_days`, `level_drop_days`, `roulette_enabled`, `promocodes_enabled`, `sms_text` (ichida `{code}` bo'lishi shart) va `sms_daily_limit` |
| GET, POST, PATCH | `/staff/users` | Xodimlar (ko'rish ham faqat Admin) |
| POST | `/staff/users/{id}/reset-totp` | Telefonini yo'qotgan xodim uchun |
| GET, POST | `/staff/messages/failed`, `/staff/messages/failed/retry` | Yetmagan xabarlar va qayta yuborish |
| GET | `/staff/audit-log` | Jurnal (faqat Admin) |

## 6.6. Ichki voqealar (outbox)

| Voqea | Nima bo'ladi |
|---|---|
| `application.approved` | Ustaga xush kelibsiz xabari |
| `coins.granted` | Ustaga necha coin, nima uchun berilgani |
| `level.reached`, `level.lost` | Yangi bosqich yoki bosqich tushgani haqida xabar |
| `gift.approved`, `gift.ready`, `gift.delivered` | Tasdiq, topshirish kodi, yakuniy xabar |
| `gift.rejected`, `gift.cancelled` | Sababi bilan ustaga xabar |
| `leaderboard.overtaken`, `leaderboard.progress` | Raqobat xabari, limit bilan |
| `leaderboard.awarded` | Oylik mukofot haqida xabar |

Hamma xabar kabinetdagi qo'ng'iroqchada turadi, tashqariga faqat kirish kodi ketadi. Topshirish kodi xabarga yozilmaydi, u sovg'aning o'z sahifasida ko'rinadi. Adminkada yangi ariza, so'rov va sovg'a so'rovlari soni bosh panelda chiqadi.

Har bir voqeada `id`, `type`, `occurred_at`, `payload` bo'ladi. Telefon raqam `payload` ga yozilmaydi, faqat ID.

## 6.7. SMS telefon (OTP Sender)

Bu ikki manzil `/api/v1` da emas, saytning ildizida: format telefondagi ilovada qotirilgan va uni o'zgartirib bo'lmaydi. Ikkalasiga ham `Authorization: Bearer <GATEWAY_KEY>` kerak, noto'g'ri bo'lsa 401.

| Metod | Manzil | Vazifa |
|---|---|---|
| GET | `/gateway/jobs` | SMS vazifalari. Vazifa bo'lmasa 25 soniyagacha kutadi, keyin `{"jobs": []}` |
| POST | `/gateway/jobs/{id}/status` | Natija: `sent`, `delivered` yoki `failed` (`error` da sababi) |

```json
{
  "jobs": [
    {
      "id": "0193f0a2-...",
      "phone": "+998901234567",
      "text": "IRONEX saytiga kirish: AK482",
      "expires_at": "2026-12-26T10:03:00.000Z",
      "expires_in": 178
    }
  ]
}
```

- Berilgan vazifa ikkinchi marta berilmaydi, muddati o'tgani umuman berilmaydi. Telefon kutib turib uzilgan bo'lsa, vazifa navbatda qoladi va qayta ulanganda beriladi.
- Holat orqaga qaytmaydi: `delivered` dan keyin kelgan `sent` e'tiborga olinmaydi, javob baribir 200.
- Xato ko'rinishi ham boshqacha: `{"error": "unauthorized", "message": "..."}`. Kodlari: 400 `invalid_request`, 401 `unauthorized`, 404 `not_found`, 503 `service_unavailable`.
- Lokal muhitda Swagger: `/gateway/docs`.
