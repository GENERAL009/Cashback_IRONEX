# IRONEX Cashback: system design

IRONEX profnastil ishlab chiqaradi, metall rezka va gibka qiladi, stellajlar yasaydi. Profnastilni o'rnatib beradigan ustalar kompaniyaga mijoz olib keladi. Bu tizim har bir usta olib kelgan zakazni hisoblaydi, unga cashback (coin) beradi, bosqichga yetganda sovg'a ochadi va ustalar orasida reyting yuritadi.

Holat: loyihalash bosqichi, kod hali yozilmagan. Sana: 2026-12-24.

## Tizim bir qarashda

```mermaid
flowchart LR
    A[Usta forma to'ldiradi] --> B{Tasdiqlash usuli}
    B -->|Telegram bot| C[Invoice bo'limi]
    B -->|Faqat telefon| C
    C --> D[Operator tekshiradi]
    D -->|Mos kelmadi| X[Rad etiladi]
    D -->|Tasdiqlandi| E[Usta kabineti va 1 ta ruletka spin]
    E --> F[Usta mijoz olib keladi]
    F --> G[Zakaz to'landi va bajarildi]
    G --> H[Coin va ball yoziladi]
    H --> I[Reyting yangilanadi]
    H --> J{Yangi bosqichga yetdimi}
    J -->|Ha| K[Sovg'a ochiladi]
    K --> L[Usta sovg'ani oladi]
```

## Hujjatlar

| Fayl | Nima haqida |
|---|---|
| [01-talablar-va-rollar.md](01-talablar-va-rollar.md) | MVP chegarasi, 3 ta rol, ruxsatlar jadvali, ekranlar |
| [02-biznes-qoidalar.md](02-biznes-qoidalar.md) | Foiz, coin, ball, bosqich, promokod, ruletka qoidalari va hisob misoli |
| [03-oqimlar.md](03-oqimlar.md) | Usta kirishidan sovg'a olishigacha 12 ta oqim, diagrammalar bilan |
| [04-arxitektura.md](04-arxitektura.md) | Modular monolit, Django, Redis, Next.js tanlovi va asoslari |
| [05-malumotlar-modeli.md](05-malumotlar-modeli.md) | Jadvallar, bog'lanishlar, cheklovlar |
| [06-api.md](06-api.md) | API manzillari, xatolar, ruxsatlar |
| [07-3d-poydevor.md](07-3d-poydevor.md) | 3D uylar uchun hozir nima qoldiriladi, nima keyinga suriladi |
| [08-mvp-reja.md](08-mvp-reja.md) | Qurish tartibi va har bosqichning qabul mezoni |
| [09-dizayn-prompt.md](09-dizayn-prompt.md) | GPT ga berib dizayn rasmlari olish uchun promptlar |

## Asosiy qarorlar

| Savol | Tavsiya | Qisqa sabab |
|---|---|---|
| Mikroservis yoki monolit | **Modular monolit** | Zakaz, coin, bosqich va sovg'a bitta tranzaksiyada yozilishi kerak |
| Python framework | **Django 5.2 LTS + Django Ninja** | Ruxsatlar, migratsiya va tranzaksiyalar tayyor keladi |
| Ma'lumotlar bazasi | **PostgreSQL 18** | Pul hisobi uchun yagona haqiqat manbai |
| Kesh | **Redis** | Reyting, sozlamalar, OTP va so'rov limiti |
| Ma'lumot transporti | **PostgreSQL outbox + Celery, broker Redis** | Kafka yoki RabbitMQ bu hajmda ortiqcha |
| Frontend | **TypeScript, Next.js 16, React 19** | Keyin 3D uchun React Three Fiber shu ilovaga qo'shiladi |
| Telegram bot | **aiogram 3** | Python, asosiy kod bilan bitta repozitoriyda |

## Tasdiqlangan qarorlar

| Sana | Qaror |
|---|---|
| 2026-12-24 | Coin naqd pulga yechilmaydi. Usta uni faqat tovarga almashtiradi, masalan mikroto'lqinli pech |

## Taxminlar

Topshiriqda aytilmagan joylarni o'zimiz tanladik. Matnda ular `[T-1]` ko'rinishida belgilangan. Raqamlarning hammasi adminkadan o'zgaradi, shuning uchun ular kodlashni to'xtatmaydi.

| Belgi | Taxmin |
|---|---|
| T-1 | 1 coin = 1 so'm |
| T-2 | "Qaysidir foizga yetganda sovg'a" degani: bosqichga yetish. Har bosqichning o'z cashback foizi va o'z sovg'asi bor |
| T-3 | Ball zakaz summasidan hisoblanadi: har 10 000 so'm uchun 1 ball. Ball sarflanmaydi |
| T-4 | Boshlang'ich bosqichlar: Bronza 2%, Kumush 2,5%, Oltin 3%, Platina 4% |
| T-5 | Cashback yetkazib berish va o'rnatish xizmatisiz, faqat mahsulot summasidan olinadi |
| T-6 | Cashback zakaz to'liq to'lanib, bajarilgandan 7 kun keyin ochiladi |
| T-7 | Mijoz uni birinchi yozdirgan ustaga 180 kun biriktiriladi |
| T-9 | Telegramni tasdiqlamagan ariza 30 daqiqadan keyin "faqat telefon" bo'lib Invoice ga tushadi |
| T-10 | Telegramsiz ustalar saytga SMS kod bilan kiradi |
| T-11 | Reyting oylik, ball bo'yicha. Promokod va ruletka yutug'i reytingga qo'shilmaydi |
| T-12 | Operator bitta zakazdan 1 000 000 coin gacha cashbackni o'zi o'tkazadi, undan yuqorisini Admin tasdiqlaydi |
| T-13 | MVP interfeysi o'zbek tilida (lotin), keyin rus tili qo'shiladi |
| T-14 | Zakazni operator adminkaga qo'lda kiritadi, 1C yoki CRM bilan ulanish MVP ga kirmaydi |

## Sizdan javob kerak bo'lgan savollar

Quyidagi uchtasi tizim tuzilishiga yoki xarajatga ta'sir qiladi. Javob kelguncha jadvaldagi taxmin bilan ketamiz.

1. **"Foizga yetganda sovg'a" ni to'g'ri tushundikmi?** Hozircha bosqich deb oldik (T-2).
2. **Bitta mijoz qayta zakaz bersa, ustaga yana cashback beriladimi?** Hozircha 180 kun ichida ha (T-7).
3. **Zakazlar hozir qayerda yuritiladi (1C, Excel, CRM)?** Bu keyingi integratsiyani belgilaydi (T-14).
