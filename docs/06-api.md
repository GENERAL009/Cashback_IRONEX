# 6. API

Asosiy manzil: `/api/v1`. Format: JSON. To'liq sxema koddan avtomatik chiqadi: `/api/v1/docs`. Maydonlar bo'yicha farq bo'lsa, o'sha sxema to'g'ri.

## 6.1. Umumiy qoidalar

- Kirish: sessiya cookie. O'zgartiruvchi so'rovlarda CSRF sarlavhasi.
- Coin, spin, promokod va sovg'a so'rovlarida `Idempotency-Key` sarlavhasi majburiy. Bir xil kalit bilan qayta yuborilgan so'rov eski natijani qaytaradi. Zakaz va to'lov yaratishda sarlavha ixtiyoriy, lekin tavsiya etiladi.
- Ro'yxatlar: `?limit=20&offset=0`, javob `{"items": [...], "count": 135}`. Bosqich, foiz va mahsulot turlari kichik ro'yxat, ular oddiy massiv.
- Saralash: `?ordering=ball` yoki `?ordering=-ball`. Ruxsat etilgan maydonlar sxemada yozilgan, boshqasi 422 qaytaradi.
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
| 503 | `service_unavailable`: Redis ishlamayapti. Kirish, promokod va topshirish kodi kutadi, zakaz, cashback, sovg'a, ariza va mijoz yozdirish ishlayveradi |

## 6.2. Ochiq

| Metod | Manzil | Vazifa |
|---|---|---|
| POST | `/public/applications` | Ariza. `channel`: `telegram` yoki `phone` |
| GET | `/public/applications/{status_token}` | Ariza holati |
| POST | `/public/applications/{status_token}/media` | Bajarilgan ishdan rasm (5 MB) yoki video (50 MB), 5 tagacha. Raqam band bo'lsa yoki son to'lsa ham javob 204, fayl saqlanmaydi |
| GET | `/public/levels` | Bosqichlar: nomi, chegarasi, foizi |
| POST | `/public/leads` | 3D konfiguratordan ustasiz mijoz. Tanlangan narsalar `context` da |
| GET | `/auth/csrf` | CSRF cookie va qiymati |
| GET | `/auth/me` | Kim kirgan va roli |
| GET | `/auth/telegram` | Bot orqali kirish havolasi. Bot ulanmagan bo'lsa `url: null` |
| POST | `/auth/telegram/verify` | Bot bergan `/kirish/telegram#<token>` dagi token, sessiya ochiladi. Eskirgan bo'lsa 401 `invalid_link` |
| POST | `/auth/otp/request` | Boshqa qurilmadan kirish uchun kod so'rash, kod botga keladi. `dev_code` faqat `DEBUG=True` da to'ladi |
| POST | `/auth/otp/verify` | Kodni tekshirish, sessiya ochish |
| POST | `/auth/staff/login` | Xodim: parol va `totp_code`. TOTP yoqilgan bo'lsa kodsiz so'rovga 401 `totp_required` |
| POST | `/auth/totp/setup`, `/auth/totp/confirm` | Xodim autentifikatorni ulaydi |
| POST | `/auth/password` | Xodim parolini almashtiradi |
| POST | `/auth/logout` | Chiqish |

Misol:

```http
POST /api/v1/public/applications

{
  "first_name": "Jasur",
  "last_name": "Karimov",
  "phone": "+998901234567",
  "region": "Toshkent viloyati",
  "district": "",
  "experience_years": 6,
  "specialties": ["Profnastil", "Shifer"],
  "age": 34,
  "team_size": 4,
  "monthly_objects": 3,
  "work_areas": "Zangiota, Sirdaryo",
  "price_per_m2": 45000,
  "warranty": "Ha, 2 yil",
  "reference_phones": ["+998901110011"],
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

Bot hali ulanmagan bo'lsa, `telegram` tanlansa ham ariza telefon yo'li bilan ketadi: `status: "new"`, `telegram_url: null`.

Telefon tizimda bor bo'lsa ham javob shu shaklda qaytadi (telefon yo'li uchun `status: "new"`), farqi bilinmaydi.

## 6.3. Usta

| Metod | Manzil | Vazifa |
|---|---|---|
| GET | `/usta/me` | Profil, balans, ball, bosqich, keyingi bosqich |
| PATCH | `/usta/me` | Profil va xabar sozlamalari |
| POST | `/usta/me/telegram-link` | Telegramni ulash havolasi |
| GET, POST | `/usta/leads` | Mijozlarim (oxirgi zakazi bilan), yangi mijoz |
| GET | `/usta/categories` | Mahsulot turlari, "Nima kerak" ro'yxati uchun |
| GET | `/usta/notifications` | Kabinetdagi xabarlar va `unread_count` |
| POST | `/usta/notifications/read` | Hammasini o'qilgan qilish |
| GET | `/usta/cashbacks` | Kutilayotgan va ochilgan cashbacklar |
| GET | `/usta/wallet/entries?direction=in` | Coin tarixi: `in` kirim, `out` chiqim |
| GET | `/usta/levels` | Bosqichlar va sovg'alari |
| GET | `/usta/gifts` | Coin do'koni |
| GET | `/usta/gift-claims` | Sovg'alarim |
| POST | `/usta/gifts/{id}/buy` | Coin evaziga olish |
| POST | `/usta/gift-claims/{id}/request` | Ochilgan sovg'ani so'rash |
| GET | `/usta/gift-claims/{id}` | Tayyor bo'lsa `pickup_code` va QR matni `qr_payload` |
| POST | `/usta/promocodes/redeem` | Promokod kiritish |
| GET | `/usta/promocodes/active` | Keyingi zakazga qo'shiladigan foiz |
| GET | `/usta/roulette` | Sektorlar, ehtimollar, qolgan spin |
| POST | `/usta/roulette/spin` | Aylantirish |
| GET | `/usta/roulette/history` | Oldingi yutuqlar |
| GET | `/usta/leaderboard?period=2027-01` (`all`: butun davr) | Birinchi 20 va o'z o'rni. `search`, `limit`, `offset` ro'yxatni varaqlaydi |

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
| GET | `/staff/statistics?date_from=2027-01-01&date_to=2027-01-31` | O, A |
| GET | `/staff/leaderboard?period=2027-01` | O, A |
| POST | `/staff/leaderboard/{period}/award` | A |
| GET | `/staff/applications/{id}` (oldingi arizalari bilan) | O, A |
| POST | `/staff/applications/{id}/release` | O, A |
| GET | `/staff/applications?status=new&verification=telegram_ok` | O, A |
| POST | `/staff/applications/{id}/claim` | O, A |
| POST | `/staff/applications/{id}/no-answer` | O, A |
| POST | `/staff/applications/{id}/approve` | O, A |
| POST | `/staff/applications/{id}/reject` | O, A |
| GET | `/staff/ustas`, `/staff/ustas/{id}` | O, A |
| PATCH | `/staff/ustas/{id}` (profil, shaxsiy foiz) | A |
| GET | `/staff/ustas/{id}/wallet-entries` | O, A |
| POST | `/staff/ustas/{id}/block`, `/unblock` | A |
| POST | `/staff/ustas/{id}/coin-adjustments` | A |
| GET, PATCH | `/staff/leads`, `/staff/leads/{id}` | O, A |
| GET | `/staff/clients` | O, A |
| POST | `/staff/clients/{id}/reassign` | A |
| GET, POST | `/staff/orders` | O, A |
| GET, PATCH | `/staff/orders/{id}` | O, A |
| POST | `/staff/orders/{id}/payments` | O, A |
| POST | `/staff/orders/{id}/transition` | O, A |
| POST | `/staff/orders/{id}/returns` (so'rov) | O, A |
| GET | `/staff/returns` | O, A |
| POST | `/staff/returns/{id}/approve`, `/reject` | A |
| GET | `/staff/cashbacks?status=needs_approval` | O ko'radi, A |
| POST | `/staff/cashbacks/{id}/approve`, `/reject` | A |
| GET | `/staff/gift-claims?status=open` (so'ralgan, tasdiqlangan va tayyorlari birga) | O, A |
| POST | `/staff/gift-claims/{id}/approve`, `/reject`, `/ready`, `/cancel` | O, A |
| POST | `/staff/gift-claims/{id}/deliver` (topshirish kodi bilan) | O, A |

Zakaz yaratishda mijoz uch yo'ldan biri bilan beriladi: `lead_id`, `client_id` yoki `client_phone` va `client_name`. Mijoz ustaga biriktirilgan bo'lsa, zakaz o'zi shu ustaga yoziladi. Yangi mijozni ustaga `usta_id` yoki `referral_code` bog'laydi.

## 6.5. Sozlamalar (o'zgartirish faqat Admin)

| Metod | Manzil | Vazifa |
|---|---|---|
| GET, POST, PATCH | `/staff/levels` | Bosqichlar va ularning sovg'alari |
| PUT | `/staff/levels` | Butun jadval bir marta: chegara, foizlar, sovg'alar. Xato bo'lsa hech narsa saqlanmaydi |
| GET, PUT | `/staff/cashback-rates` | Bosqich va mahsulot turi bo'yicha foizlar |
| POST | `/staff/cashback-rates/preview` | O'zgarish ta'sirini oldindan ko'rish |
| GET, POST, PATCH, DELETE | `/staff/gifts` | Sovg'alar va ombor. So'rovi yoki bosqichi bor sovg'a o'chmaydi: 409 `gift_in_use` |
| GET, POST, PATCH | `/staff/promocodes` | Promokodlar |
| GET, POST | `/staff/roulette/campaigns` | Har o'zgarish yangi versiya yaratadi, javobda 1 spin narxi `expected_cost` |
| POST | `/staff/roulette/campaigns/{id}/activate`, `/deactivate` | Yoqish, butunlay o'chirish |
| GET, POST, PATCH | `/staff/categories` | Mahsulot turlari |
| POST | `/staff/media` (multipart, `file`) | Rasm yuklash, O va A. `id` sovg'aning `image_id` siga beriladi |
| GET, PATCH | `/staff/settings` | Limitlar va muddatlar |
| GET, POST, PATCH | `/staff/users` | Xodimlar (ko'rish ham faqat Admin) |
| POST | `/staff/users/{id}/reset-totp` | Telefonini yo'qotgan xodim uchun |
| GET, POST | `/staff/messages/failed`, `/staff/messages/failed/retry` | Yetmagan xabarlar va qayta yuborish |
| GET | `/staff/audit-log` | Jurnal (faqat Admin) |

## 6.6. Ichki voqealar (outbox)

| Voqea | Nima bo'ladi |
|---|---|
| `application.approved`, `application.rejected` | Ustaga xabar |
| `lead.created` | Operatorlar guruhiga Telegram xabari |
| `order.created` | Ustaga "mijozingiz zakaz berdi" |
| `cashback.pending`, `cashback.available`, `cashback.reversed`, `cashback.cancelled` | Ustaga xabar |
| `level.reached` | Tabrik va sovg'a haqida xabar |
| `gift.requested` | Operatorlar guruhiga xabar |
| `gift.approved`, `gift.ready`, `gift.delivered` | Tasdiq, topshirish kodi, yakuniy xabar |
| `gift.rejected`, `gift.cancelled` | Sababi bilan ustaga xabar |
| `leaderboard.overtaken` | Raqobat xabari, limit bilan |

SMS faqat Telegrami ulanmagan ustaga va faqat kirish kodi, ariza natijasi va tayyor sovg'a uchun ketadi. Provayder hozircha ulanmagan. Qolgan xabarlar Telegram ulangan ustaga boradi. Ustaga tegishli har xabar kabinetdagi ro'yxatda ham turadi, faqat topshirish kodisiz.

Har bir voqeada `id`, `type`, `occurred_at`, `payload` bo'ladi. Telefon raqam `payload` ga yozilmaydi, faqat ID.
