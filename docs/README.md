# IRONEX Cashback: system design

IRONEX profnastil ishlab chiqaradi, metall rezka va gibka qiladi, stellajlar yasaydi. Bu tizim korxona bilan ishlaydigan ustalarni rag'batlantiradi: admin ustani o'zi tanlab coin beradi, usta coinni sovg'aga almashtiradi, oxirgi davrda olingan coin esa bosqich rangi va reytingni belgilaydi.

Oxirgi yangilanish: 2026-12-26.

## Tizim bir qarashda

```mermaid
flowchart LR
    A[Usta saytda ariza to'ldiradi] --> C[Invoice bo'limi]
    C --> D[Operator qo'ng'iroq qilib tekshiradi]
    D -->|Mos kelmadi| X[Rad etiladi]
    D -->|Qabul qilindi| E[Usta SMS kod bilan kabinetga kiradi, 1 ta ruletka spin]
    E --> F[Admin ustaga coin beradi]
    F --> I[Reyting yangilanadi]
    F --> J[Bosqich rangi yangilanadi]
    F --> S[Usta coinni sovg'aga almashtiradi]
    S --> L[Usta sovg'ani oladi]
```

## Hujjatlar

| Fayl | Nima haqida |
|---|---|
| [01-talablar-va-rollar.md](01-talablar-va-rollar.md) | MVP chegarasi, 3 ta rol, ruxsatlar jadvali, ekranlar |
| [02-biznes-qoidalar.md](02-biznes-qoidalar.md) | Coin, bosqich, promokod va ruletka qoidalari |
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
| Mikroservis yoki monolit | **Modular monolit** | Coin, bosqich va sovg'a bitta tranzaksiyada yozilishi kerak |
| Python framework | **Django 5.2 LTS + Django Ninja** | Ruxsatlar, migratsiya va tranzaksiyalar tayyor keladi |
| Ma'lumotlar bazasi | **PostgreSQL 18** | Pul hisobi uchun yagona haqiqat manbai |
| Kesh | **Redis** | Reyting va so'rov limiti |
| Ma'lumot transporti | **PostgreSQL outbox + Celery, broker Redis** | Kafka yoki RabbitMQ bu hajmda ortiqcha |
| Frontend | **TypeScript, Next.js 16, React 19** | Keyin 3D uchun React Three Fiber shu ilovaga qo'shiladi |

## Tasdiqlangan qarorlar

| Sana | Qaror |
|---|---|
| 2026-12-24 | Coin naqd pulga yechilmaydi. Usta uni faqat tovarga almashtiradi, masalan mikroto'lqinli pech |
| 2026-12-26 | Arizalar boshidan oxirigacha saytda yuradi |
| 2026-12-26 | Usta SMS kod bilan kiradi, SMS ni korxonaning SIM kartali telefoni yuboradi. SMS ketmasa yoki 2 daqiqada kelmasa, kodni Telegram bot beradi. Bot boshqa ish qilmaydi |
| 2026-12-26 | Coinni faqat admin beradi, qaysi ustaga berishni o'zi tanlaydi. Usta mijoz yozdirmaydi, zakaz coin bermaydi |
| 2026-12-29 | Zakazda usta tanlanadi. Zakaz 100% to'lanib, bajarilgach coin mahsulot foizidan darhol o'zi yoziladi. Qo'lda berishni admin davom ettiradi. 2026-12-26 dagi "zakaz coin bermaydi" qarori bekor |
| 2026-12-26 | Bosqich rangi faqat ko'rinish: foiz va imtiyoz bermaydi. Oxirgi davrda olingan coinga qaraydi, coin kelmasa asta tushadi, sarflash ta'sir qilmaydi |

## Taxminlar

Topshiriqda aytilmagan joylarni o'zimiz tanladik. Matnda ular `[T-1]` ko'rinishida belgilangan. Raqamlarning hammasi adminkadan o'zgaradi, shuning uchun ular kodlashni to'xtatmaydi.

| Belgi | Taxmin |
|---|---|
| T-1 | 1 coin = 1 so'm |
| T-2 | Bosqich davri oxirgi 90 kun. Coin kelmasa bitta bosqich pastga, keyingisiga yana 30 kundan keyin |
| T-3 | Ball olib tashlandi: bosqich va reyting admin bergan coindan hisoblanadi |
| T-4 | Boshlang'ich chegaralar: Bronza 0, Kumush 1 000 000, Oltin 3 000 000, Platina 6 000 000 coin |
| T-10 | Ustaga parol kerak emas, u faqat kod bilan kiradi. Xodimlar esa parol va autentifikator bilan kiradi |
| T-11 | Reyting oylik, shu oyda admin bergan coin bo'yicha. Promokod va ruletka yutug'i reytingga qo'shilmaydi |
| T-13 | MVP interfeysi o'zbek tilida (lotin), keyin rus tili qo'shiladi |
| T-14 | Zakazni operator adminkaga qo'lda kiritadi, 1C yoki CRM bilan ulanish MVP ga kirmaydi |

## Sizdan javob kerak bo'lgan savollar

Javob kelguncha jadvaldagi taxmin bilan ketamiz.

1. **90 kun, 30 kun va chegaralar to'g'rimi?** Hammasi adminkadan o'zgaradi (T-2, T-4).
2. **Zakazlar hozir qayerda yuritiladi (1C, Excel, CRM)?** Bu keyingi integratsiyani belgilaydi (T-14).
