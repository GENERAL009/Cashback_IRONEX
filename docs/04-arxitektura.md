# 4. Arxitektura

## 4.1. Umumiy ko'rinish

```mermaid
flowchart TB
    subgraph Foydalanuvchilar
        U[Usta, telefon]
        O[Operator va Admin, kompyuter]
    end
    subgraph Server
        P[Caddy: HTTPS va yo'naltirish]
        W[Next.js: usta kabineti va adminka]
        A[Django API]
        C[Celery worker]
        Z[Celery beat: jadval]
        B[Telegram bot: kirish kodi]
    end
    subgraph Saqlash
        DB[(PostgreSQL)]
        R[(Redis)]
        F[(Fayllar, S3 mos)]
    end
    S[SIM kartali telefon: OTP Sender] -->|SMS vazifasini so'raydi| P
    U --> P
    O --> P
    P --> W
    P --> A
    W --> A
    A --> DB
    A --> R
    A --> F
    B --> DB
    B --> R
    Z --> R
    R --> C
    C --> DB
```

API, worker, beat va bot **bitta kod bazasi**, to'rtta alohida jarayon. Fon vazifalari va bot biznes qoidasini takrorlamaydi, API ishlatadigan servis funksiyalarining o'zini chaqiradi.

## 4.2. Modular monolit yoki mikroservis

**Tavsiya: modular monolit.**

| Mezon | Modular monolit | Mikroservis |
|---|---|---|
| Coin, bosqich, sovg'ani birga yozish | Oddiy tranzaksiya | Saga, kompensatsiya, qisman xatolar |
| Ishga tushirish | 1 server, Docker Compose | Har servisga deploy, tarmoq, monitoring |
| Xatoni topish | Bitta log | Servislararo kuzatuv kerak |
| Alohida masshtablash | Jarayon darajasida (API, worker) | To'liq |
| Kichik jamoaga mosligi | Yuqori | Past |

Asosiy sabab pul: mikroservisda "coin yozildi, lekin sovg'a ochilmadi" degan holatlar paydo bo'ladi va ularni tuzatishga alohida mexanizm kerak.

**Qachon ajratish kerak bo'ladi:**
- 3D modellarni qayta ishlash serverni band qilsa, u alohida worker yoki servisga chiqadi (birinchi nomzod).
- Xabarlar hajmi asosiy ishga xalaqit bersa, bildirishnoma alohida chiqadi.
- Bir necha mustaqil jamoa bitta kodga xalaqit berib qolsa.

Hamyon eng oxirida ajratiladi yoki umuman ajratilmaydi.

## 4.3. Modullar

```mermaid
flowchart TD
    identity[identity: foydalanuvchi, rol, kirish]
    applications[applications: Invoice arizalari]
    crm[crm: usta, so'rov, zakaz]
    catalog[catalog: mahsulot, media]
    loyalty[loyalty: coin berish, bosqich, hamyon]
    rewards[rewards: sovg'a, topshirish]
    promo[promo: promokod, ruletka]
    leaderboard[leaderboard: reyting]
    notifications[notifications: kabinetdagi xabarlar, SMS navbati]
    audit[audit: jurnal]
    applications --> identity
    applications --> crm
    applications --> promo
    crm --> catalog
    crm --> loyalty
    loyalty --> rewards
    promo --> loyalty
    promo --> rewards
    rewards --> loyalty
    leaderboard --> loyalty
```

`audit` va `notifications` ni hamma modul ishlatadi, shuning uchun chizmada ko'rsatilmagan.

Qoidalar:
1. Modul boshqa modulning jadvaliga to'g'ridan-to'g'ri yozmaydi. Faqat uning `services.py` dagi ochiq funksiyasini chaqiradi.
2. Coin balansini faqat `loyalty` o'zgartiradi. Promokod, ruletka va sovg'a undan so'raydi.
3. `rewards` `loyalty` dan foydalanadi (do'kon coin yechadi), teskari bog'liqlik yo'q. Bosqich sovg'a bermaydi.
4. Modul chegaralari CI da `import-linter` bilan tekshiriladi.

```
backend/
  config/            sozlamalar
  modules/
    loyalty/
      models.py      jadvallar
      services.py    boshqa modullarga ochiq funksiyalar
      api.py         HTTP manzillar
      tasks.py       fon vazifalari
frontend/
  app/(public)/      landing, ariza
  app/(usta)/        usta kabineti
  app/(staff)/       adminka
```

## 4.4. Python framework

**Tavsiya: Django 5.2 LTS va Django Ninja.**

| | Django + Ninja | Django + DRF | FastAPI |
|---|---|---|---|
| Rol, sessiya, migratsiya, tranzaksiya | Tayyor | Tayyor | O'zingiz yig'asiz |
| OpenAPI sxemasi | Ichida | Qo'shimcha paket | Ichida |
| Tip tekshiruvi (Pydantic) | Bor | Yo'q | Bor |
| Yetuklik | Yaxshi | Eng yuqori | Yuqori |
| Bu loyihaga mosligi | **Eng mos** | Yaxshi muqobil | Ko'p asinxron ulanish kerak bo'lsa |

Bu tizimning og'irligi tezlikda emas, ruxsat va hisob to'g'riligida, Django shu tomondan kuchli. Jamoa DRF ni yaxshi bilsa, uni olish ham to'g'ri: arxitektura o'zgarmaydi.

Versiya: eng yangi reliz 6.1, lekin uning xavfsizlik yangilanishlari 2027-yil dekabrda tugaydi. 5.2 LTS esa 2028-yil aprelgacha qo'llanadi ([manba](https://endoflife.date/django)). Keyin navbatdagi LTS ga o'tiladi.

Django Admin faqat dasturchilar uchun, faqat o'qish rejimida qoladi. Operator va Admin Next.js dagi adminkada ishlaydi.

## 4.5. Kesh: Redis

| Nima | Muddat | Tozalash |
|---|---|---|
| Foiz, bosqich, sozlamalar | 10 daqiqa | Admin saqlaganda darhol |
| Reyting | 60 soniya | Muddat bilan |
| Sovg'alar katalogi | 5 daqiqa | O'zgarganda |
| So'rov limiti hisoblagichlari | 1 daqiqadan 1 soatgacha | Muddat bilan |
| SMS telefon ulanganmi | 60 soniya | Har so'rovda yangilanadi |

**Keshlanmaydi:** coin balansi, sovg'a qoldig'i, spin huquqi. Ular har doim PostgreSQL dan o'qiladi. Coin berishda bosqichlar ham bazadan olinadi, kesh faqat ekranda ko'rsatish uchun.

Redis bir vaqtda broker ham bo'lgani uchun `maxmemory-policy noeviction` qo'yiladi va har bir kesh kalitiga muddat beriladi. Aks holda xotira to'lganda navbatdagi vazifalar o'chib ketishi mumkin. Yuklama oshsa, kesh va broker ikki alohida Redis ga ajratiladi.

## 4.6. Ma'lumot transporti

**Tavsiya: PostgreSQL outbox + Celery, broker sifatida Redis.**

```mermaid
sequenceDiagram
    participant A as Django
    participant D as PostgreSQL
    participant B as Celery beat
    participant W as Worker
    A->>D: Bitta tranzaksiya: coin, bosqich va outbox yozuvi
    B->>W: Har 5 soniyada outbox ni tekshir
    W->>D: Yuborilmagan yozuvlarni qulflab oladi
    W->>D: Kabinetdagi xabarni yozadi
    alt Yozildi
        W->>D: Yuborildi deb belgilaydi
    else Xato
        W->>D: Keyingi urinish vaqti, oraliq oshib boradi
    end
```

- Outbox: xabar yuborish niyati asosiy o'zgarish bilan birga bazaga yoziladi. Server o'sha soniyada o'chsa ham xabar yo'qolmaydi.
- Xabar kamdan-kam ikki marta borishi mumkin. Pul amallari takrorlanmas kalit bilan himoyalangan, ularda bunday bo'lmaydi.
- 8 marta urinib bo'lmasa, yozuv "xato" ro'yxatiga o'tadi va adminkada ko'rinadi.

| Variant | Hozir kerakmi | Qachon qaytamiz |
|---|---|---|
| **Redis** | Ha. Kesh uchun baribir turibdi | |
| RabbitMQ | Yo'q | Murakkab yo'naltirish yoki katta navbat kerak bo'lsa |
| Kafka | Yo'q | Bir necha mustaqil tizim bitta voqealar oqimini o'qisa |

Celery hujjatida Redis va RabbitMQ barqaror, Kafka esa eksperimental broker deb berilgan ([manba](https://docs.celeryq.dev/en/main/getting-started/backends-and-brokers/)). Outbox bo'lgani uchun brokerni keyin almashtirish biznes kodiga tegmaydi.

Ekranni yangilash: reyting va Invoice ro'yxati har 30 soniyada qayta so'raydi. WebSocket MVP da kerak emas.

## 4.7. Frontend

**Tavsiya: TypeScript, Next.js 16, React 19, Tailwind CSS.**

- **3D sababi:** React Three Fiber Three.js ni React ichida ishlatadi. Fiber 9 aynan React 19 uchun ([manba](https://r3f.docs.pmnd.rs/getting-started/installation)). 3D sahifa shu ilovaga yangi bo'lim bo'lib qo'shiladi, qayta yozish kerak bo'lmaydi.
- **Bitta ilova:** landing, kabinet va adminka bitta loyihada, uchta alohida bo'lim. Har biri faqat o'z kodini yuklaydi.
- **Tiplar:** API ning OpenAPI sxemasidan TypeScript tiplari avtomatik yaratiladi.
- **Telefon:** kabinet PWA bo'ladi, bosh ekranga o'rnatiladi.

| Muqobil | Nega tanlanmadi |
|---|---|
| Vue yoki Nuxt | Yaxshi, TresJS orqali 3D ham bor, lekin 3D ekotizimi React da kattaroq |
| Flutter | Mobil ilova uchun kuchli, web 3D va adminka uchun noqulay |
| Django shablonlari | Tez boshlanadi, 3D konfiguratorda qayta yozishga majbur qiladi |

## 4.8. Versiyalar

2026-12-24 holatiga rasmiy manbalar va paket reyestrlaridan tekshirildi. Kod boshlanganda yana tekshirib, aniq versiya qotiriladi.

| Texnologiya | Versiya | Izoh |
|---|---|---|
| Django | 5.2 LTS | Oxirgi tuzatish 5.2.20 |
| Django Ninja | 1.8 | |
| Celery | 5.7 | |
| aiogram | 3.34 | Telegram bot, 2026-12-26 da tekshirildi |
| PostgreSQL | 18 | |
| Next.js | 16.5 | Webpack o'rniga Turbopack ishlatiladi |
| React | 19.3 | Fiber 9.8 React 19.4 dan pastini talab qiladi |
| React Three Fiber | 9.8 | Faqat 3D bosqichida o'rnatiladi |

Next.js uchun deyarli har oy xavfsizlik yangilanishi chiqmoqda ([manba](https://nextjs.org/blog)). Oylik yangilash tartibini boshidan yo'lga qo'yish kerak.

## 4.9. Xavfsizlik va shaxsiy ma'lumotlar

- Sessiya: `HttpOnly`, `Secure`, `SameSite=Lax` cookie va CSRF himoyasi. Token `localStorage` da saqlanmaydi.
- Parollar bazada xesh holida, kirish kodlari esa kalitli xesh (HMAC) holida turadi. Kod API javobiga va logga chiqmaydi. SMS matni telefonga berilgach yoki muddati o'tgach bazadan o'chiriladi, kod yozuvlari bir haftadan keyin.
- Kirishga urinishlar bir raqam va bir manzil bo'yicha cheklangan.
- Maxfiy kalitlar, baza paroli, bot tokeni va SMS telefon kaliti (`GATEWAY_KEY`, kamida 32 belgi) kodda emas, server muhit o'zgaruvchilarida.
- Loglarda telefon yashiriladi: `+998 90 *** ** 67`.
- Ariza formasi: IP va telefon bo'yicha limit, botlardan himoya.
- Hamyon yozuvlarini baza foydalanuvchisi o'zgartira yoki o'chira olmaydi, faqat qo'sha oladi.
- Ma'lumot joylashuvi: Spot xabariga ko'ra, 2026-yil bahoridagi o'zgarishdan keyin biometrik, genetik va aloqa operatorlari abonentlari ma'lumotlari O'zbekistonda saqlanishi shart, boshqalari shartlar bilan chet elda ham mumkin ([manba](https://www.spot.uz/oz/2026/03/27/personal-information/)). Eng sodda yo'l: serverni O'zbekistonda olish. Yakuniy javobni yurist beradi.

## 4.10. Joylashtirish

- SMS telefon serverga faqat HTTPS orqali ulanadi. Uning so'rovi 25 soniyagacha ochiq turadi, shuning uchun proksi kutish vaqti 60 soniyadan kam bo'lmasin va API oqimli (thread) worker bilan ishlasin: bitta so'rov butun jarayonni band qilmasin.
- Bitta bot tokeni bir vaqtda faqat bitta joyda ishlaydi. Lokal, sinov va ishchi muhitga alohida botlar kerak.
- Boshlanish: 1 ta server (4 vCPU, 8 GB RAM, 100 GB SSD, taxminiy), Docker Compose. Yuklama o'lchangandan keyin o'zgartiriladi.
- Ikki muhit: sinov va ishchi.
- Baza zaxirasi har kecha **boshqa serverga** nusxalanadi, WAL arxivi bilan yo'qotish bir necha daqiqagacha kamayadi.
- Kuzatuv: xatolar uchun Sentry (yoki o'z serverida GlitchTip), sayt ishlashini tekshiruvchi, navbat uzunligi va outbox xatolari uchun ogohlantirish.
- Har kecha tekshiruv: har bir hamyon balansi yozuvlar yig'indisiga tengmi. Farq chiqsa Adminga xabar boradi.
