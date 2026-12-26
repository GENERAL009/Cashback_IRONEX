# 8. MVP qurish rejasi

Bosqichlar tartib bo'yicha, har biri oxirida ishlaydigan qism chiqadi. Muddatlar yozilmagan, chunki jamoa tarkibi ma'lum emas.

```mermaid
flowchart LR
    A[1 Poydevor] --> B[2 Ariza va Invoice]
    B --> C[3 So'rov va zakaz]
    C --> D[4 Coin berish]
    D --> E[5 Sovg'alar]
    E --> F[6 Promokod, ruletka, reyting]
    F --> G[7 Sinov guruhi]
    G --> H[8 3D]
```

| Bosqich | Nima quriladi | Qachon tayyor deymiz |
|---|---|---|
| **1. Poydevor** | Repozitoriy, Docker, CI, kirish, rollar, audit, xodimlar | Admin operator qo'shadi, operator ruxsatsiz sahifaga kira olmaydi |
| **2. Ariza va Invoice** | Forma, Invoice, SMS va Telegram kod bilan kirish, xabarlar | Usta saytda ariza qoldiradi, qabul qilingach haqiqiy raqamiga kelgan kod bilan kabinetga kiradi, o'sha kod ikkinchi marta o'tmaydi |
| **3. So'rov va zakaz** | Katalog, saytdan so'rov, zakaz, to'lov | Konfiguratordan kelgan so'rov zakazga aylanib, oxirgi holatgacha boradi |
| **4. Coin berish** | Hamyon, bosqich rangi, berish tarixi | Admin bergan coin ustaning balansida, tarixida va reytingida darhol ko'rinadi |
| **5. Sovg'alar** | Do'kon, ruletka sovg'asi, topshirish kodi | Usta sovg'ani kod bilan oladi, ombor to'g'ri kamayadi |
| **6. O'yin qismi** | Promokod, ruletka, reyting | Admin hammasini kodsiz sozlaydi |
| **7. Sinov guruhi** | 10-20 usta bilan haqiqiy ish | Bir oy davomida hamyon tekshiruvida farq chiqmaydi |
| **8. 3D** | [7-hujjat](07-3d-poydevor.md) | Alohida rejalashtiriladi |

Sinov guruhiga 5-bosqichdan keyin ham chiqsa bo'ladi: coin va sovg'aning o'zi foyda beradi, 6-bosqich esa raqobat qo'shadi.

## 8.1. Majburiy testlar

| Holat | Kutilgan natija |
|---|---|
| Coin berish so'rovi ikki marta yuborildi | Coin bir marta yoziladi |
| Operator coin bermoqchi bo'ldi | 403, hech narsa yozilmaydi |
| Ikki tuzatish bir vaqtda keldi | Balans 0 dan pastga tushmaydi |
| 1 dona qolgan sovg'ani ikki usta bir vaqtda oldi | Bittasi oladi, ikkinchisining coini yechilmaydi |
| Spin paytida internet uzildi, usta qayta bosdi | O'sha natija, bitta spin sarflanadi |
| Birov ustaning raqami bilan kirish kodini so'radi | Kod faqat ustaning o'ziga boradi, so'ragan odam kira olmaydi |
| Usta botga birovning kontaktini yubordi | Kod berilmaydi |
| Bitta to'g'ri kod bir vaqtda ikki marta yuborildi | Bittasi kiradi |
| SMS telefon javobni kutib turib uzildi | SMS yo'qolmaydi, qayta ulanganda beriladi |
| Zakaz bajarildi va to'landi | Hech kimga coin yozilmaydi |
| Usta davrda coin olmadi | Bosqich bittaga tushadi, keyingisiga belgilangan kundan keyin |
| Usta coinni sarfladi | Bosqich o'zgarmaydi |
| Promokod yoki ruletkadan coin yutildi | Bosqich va reytingga qo'shilmaydi |
| Redis o'chdi | Zakaz va coin saqlanadi, xabarlar keyin ketadi |
| Usta boshqa ustaning sovg'a so'rovi ID sini so'radi | 404 |

## 8.2. Xavflar

| Xavf | Chora |
|---|---|
| Operator zakazni kech yoki xato kiritadi | Kutilayotgan ishlar panelda ko'rinadi, keyin 1C integratsiyasi |
| Berilgan coin foydani yeb qo'yadi | Bosh panelda oylar bo'yicha berilgan coin, uni savdo bilan solishtirish |
| SMS telefon o'chib qoladi yoki operator SIM kartani cheklaydi | Sayt o'zi Telegramga o'tadi, Sozlamalarda telefon ulangani ko'rinadi. SMS ko'paysa, provayder bilan shartnoma |
| Ruletkaning huquqiy holati | Ishga tushirishdan oldin yurist xulosasi, ruletka bitta tugma bilan o'chadi |
| Ustalar saytga qaytmaydi | Oylik reyting, ruletka va kabinetdagi xabarlar |

## 8.3. Boshlashdan oldin kerak bo'ladigan narsalar

1. [README dagi savollarga](README.md#sizdan-javob-kerak-bolgan-savollar) javob.
2. Haqiqiy bosqich chegaralari va sovg'alar ro'yxati.
3. Mahsulotlar ro'yxati: SKU, o'lcham, RAL rang, narx.
4. Logotip va brend ranglari.
5. Domen va server.
6. SMS uchun doim yoniq turadigan, SIM kartali Android telefon va Telegram bot tokeni.
