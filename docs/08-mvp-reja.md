# 8. MVP qurish rejasi

Bosqichlar tartib bo'yicha, har biri oxirida ishlaydigan qism chiqadi. Muddatlar yozilmagan, chunki jamoa tarkibi ma'lum emas.

```mermaid
flowchart LR
    A[1 Poydevor] --> B[2 Ariza va Invoice]
    B --> C[3 Mijoz va zakaz]
    C --> D[4 Cashback]
    D --> E[5 Sovg'alar]
    E --> F[6 Promokod, ruletka, reyting]
    F --> G[7 Sinov guruhi]
    G --> H[8 3D]
```

| Bosqich | Nima quriladi | Qachon tayyor deymiz |
|---|---|---|
| **1. Poydevor** | Repozitoriy, Docker, CI, kirish, rollar, audit, xodimlar | Admin operator qo'shadi, operator ruxsatsiz sahifaga kira olmaydi |
| **2. Ariza va Invoice** | Forma, bot, Invoice, xabarlar, SMS | Telegram va telefon orqali kelgan ikkala ariza tasdiqlanib, usta kabinetga kiradi |
| **3. Mijoz va zakaz** | Katalog, lead, biriktirish, zakaz, to'lov | Bir mijozni ikki usta yozdira olmaydi, zakaz oxirgi holatgacha boradi |
| **4. Cashback** | Foizlar, hamyon, ball, bosqich, kutish, qaytarish | [2.4 dagi misol](02-biznes-qoidalar.md#24-cashback-hisobi) aynan shu raqamlar bilan chiqadi |
| **5. Sovg'alar** | Bosqich sovg'asi, do'kon, topshirish kodi | Usta sovg'ani kod bilan oladi, ombor to'g'ri kamayadi |
| **6. O'yin qismi** | Promokod, ruletka, reyting | Admin hammasini kodsiz sozlaydi |
| **7. Sinov guruhi** | 10-20 usta bilan haqiqiy ish | Bir oy davomida hamyon tekshiruvida farq chiqmaydi |
| **8. 3D** | [7-hujjat](07-3d-poydevor.md) | Alohida rejalashtiriladi |

Sinov guruhiga 5-bosqichdan keyin ham chiqsa bo'ladi: mijoz, cashback va sovg'aning o'zi foyda beradi, 6-bosqich esa raqobat qo'shadi.

## 8.1. Majburiy testlar

| Holat | Kutilgan natija |
|---|---|
| Cashback ochish vazifasi ikki marta ishga tushdi | Coin bir marta yoziladi |
| 1 dona qolgan sovg'ani ikki usta bir vaqtda oldi | Bittasi oladi, ikkinchisining coini yechilmaydi |
| Spin paytida internet uzildi, usta qayta bosdi | O'sha natija, bitta spin sarflanadi |
| Usta birovning kontaktini yubordi | Bot qabul qilmaydi |
| Zakaz oldin to'landi, keyin bajarildi va aksincha | Ikkalasida ham bitta cashback |
| Admin foizni o'zgartirdi | Eski cashbacklar o'zgarmaydi |
| Coin sarflangandan keyin tovar qaytdi | Balans manfiy, yangi sovg'a so'rab bo'lmaydi |
| Usta birdan ikki bosqich sakradi | Ikkala sovg'a ochiladi |
| Redis o'chdi | Zakaz va cashback saqlanadi, xabarlar keyin ketadi |
| Usta boshqa ustaning cashback ID sini so'radi | 404 |

## 8.2. Xavflar

| Xavf | Chora |
|---|---|
| Operator zakazni kech yoki xato kiritadi | Kutilayotgan ishlar panelda ko'rinadi, keyin 1C integratsiyasi |
| Cashback foydani yeb qo'yadi | Foizlarni kiritishdan oldin mahsulot marjasi bilan solishtirish, umumiy maksimum |
| Ruletkaning huquqiy holati | Ishga tushirishdan oldin yurist xulosasi, ruletka bitta tugma bilan o'chadi |
| Ustalar saytga qaytmaydi | Telegram xabarlari va oylik reyting |

## 8.3. Boshlashdan oldin kerak bo'ladigan narsalar

1. [README dagi 3 ta savolga](README.md#sizdan-javob-kerak-bolgan-savollar) javob.
2. Haqiqiy foizlar, bosqichlar va sovg'alar ro'yxati.
3. Mahsulotlar ro'yxati: SKU, o'lcham, RAL rang, narx.
4. Logotip va brend ranglari.
5. BotFather da ochilgan Telegram bot, domen va server.
6. SMS provayder bilan shartnoma.
