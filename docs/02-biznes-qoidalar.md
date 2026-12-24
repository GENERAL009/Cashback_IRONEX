# 2. Biznes qoidalari

Bu fayldagi barcha raqamlar boshlang'ich qiymat. Admin ularni adminkadan o'zgartiradi.

## 2.1. Coin va ball

| | Coin | Ball |
|---|---|---|
| Vazifasi | Sarflanadigan mukofot | Yutuq ko'rsatkichi |
| Qayerdan keladi | Zakaz, promokod, ruletka | Faqat zakaz |
| Hisob | Zakaz summasidan % | Har 10 000 so'mga 1 ball `[T-3]` |
| Kamayadimi | Ha, sovg'a olganda | Faqat mijoz tovarni qaytarganda |
| Nimaga ta'sir qiladi | Sovg'alar do'koni | Bosqich va reyting |

Ikkalasini ajratishning sababi: coin sarflagan usta reytingda orqaga tushmaydi, promokod olgan usta esa haqiqiy savdosiz oldinga chiqmaydi. Ball foizga emas, zakaz summasiga bog'langan, shuning uchun yuqori bosqichdagi usta reytingda ortiqcha ustunlik olmaydi.

## 2.2. Bosqichlar `[T-2] [T-4]`

| Bosqich | Kerakli ball | Taxminiy savdo | Cashback | Bosqich sovg'asi (misol) |
|---|---:|---:|---:|---|
| Bronza | 0 | 0 | 2% | Ruletkada 1 ta spin |
| Kumush | 5 000 | 50 mln so'm | 2,5% | Ish kiyimi to'plami |
| Oltin | 20 000 | 200 mln so'm | 3% | Shurupovert |
| Platina | 50 000 | 500 mln so'm | 4% | Katta sovg'a (admin tanlaydi) |

- Usta yangi foizga yetganda sovg'a **bepul ochiladi**, coin yechilmaydi.
- Har bir bosqich sovg'asi ustaga bir marta beriladi.
- Usta birdaniga ikki bosqich sakrasa, ikkala sovg'a ham ochiladi.
- Ball yil oxirida nolga tushmaydi.
- Admin bosqich chegarasini ko'tarsa, avval yetgan usta bosqichini yo'qotmaydi.

## 2.3. Foizni aniqlash tartibi

Tizim birinchi mos kelgan qoidani oladi:

```mermaid
flowchart TD
    S[Zakaz qatori] --> A{Usta uchun shaxsiy foiz bormi}
    A -->|Ha| R[Shu foiz]
    A -->|Yo'q| B{Bosqich va mahsulot turi uchun foiz bormi}
    B -->|Ha| R
    B -->|Yo'q| C[Bosqichning asosiy foizi]
    C --> R
    R --> P{Foiz oshiradigan promokod bormi}
    P -->|Ha| Q[Promokod foizi qo'shiladi]
    P -->|Yo'q| M[Umumiy maksimum bilan cheklanadi]
    Q --> M
    M --> F[Yakuniy foiz zakazga yozib qo'yiladi]
```

- Mahsulot turlari: profnastil, metall rezka, metall gibka, stellaj. Har biriga alohida foiz qo'yish mumkin.
- Umumiy maksimum: 10%. Xato bilan 30% yozib qo'yishdan himoya qiladi.
- Foiz cashback yaratilgan paytda zakazga **nusxalanadi**. Admin ertaga foizni o'zgartirsa, eski zakazlar o'zgarmaydi.
- Bosqich shu zakaz balli qo'shilishidan **oldingi** holat bo'yicha olinadi.

## 2.4. Cashback hisobi

```
coin = har bir qator uchun: mahsulot summasi × foiz, butun songa pastga yaxlitlanadi
ball = zakazning mahsulot summasi ÷ 10 000, pastga yaxlitlanadi
```

- Yetkazib berish va o'rnatish xizmati hisobga kirmaydi `[T-5]`.
- Chegirma bo'lsa, chegirmadan keyingi summa olinadi.
- Zakaz to'liq to'langan **va** bajarilgan bo'lishi kerak.
- Shundan keyin coin 7 kun "kutilmoqda" holatida turadi `[T-6]`. Usta uni ko'radi, lekin sarflay olmaydi.

### Misol

Jasur usta Kumush bosqichida (2,5%), 17 600 balli bor. U olib kelgan mijoz 24 000 000 so'mlik profnastil oldi.

| Qadam | Hisob | Natija |
|---|---|---:|
| Coin | 24 000 000 × 2,5% | 600 000 coin |
| Ball | 24 000 000 ÷ 10 000 | 2 400 ball |
| Yangi ball | 17 600 + 2 400 | 20 000 ball |
| Bosqich | 20 000 ga yetdi | Oltin, shurupovert ochildi |
| Keyingi zakaz | | 3% bilan hisoblanadi |

## 2.5. Mijoz kimga tegishli `[T-7]`

1. Mijoz telefon raqami bo'yicha aniqlanadi.
2. Uni birinchi yozdirgan ustaga 180 kun biriktiriladi. Shu muddatdagi barcha zakazlari shu ustaga hisoblanadi.
3. Ikkinchi usta o'sha mijozni yozdirsa, unga "bu mijoz allaqachon ro'yxatda" deyiladi. Birinchi ustaning ismi ko'rsatilmaydi.
4. Mijoz o'zi kelib ustaning referal kodini aytsa, operator zakazni shu ustaga bog'laydi.
5. IRONEX da usta yozdirishidan oldin ochiq zakazi bo'lgan mijoz ustaga biriktirilmaydi.
6. Bahsli holatni Admin hal qiladi va sababini yozadi.

## 2.6. Firibgarlikdan himoya

| Xavf | Chora |
|---|---|
| Usta o'zini mijoz qilib yozdiradi | Usta va mijoz telefoni bir xil bo'lsa, zakaz Admin tasdig'iga tushadi |
| Operator tanishiga soxta zakaz yozadi | 1 000 000 coindan katta cashbackni Admin tasdiqlaydi `[T-12]`, zakazga hujjat raqami majburiy |
| Limitdan qochib zakazni bo'lish | Bir ustaga bir kunda ochilgan cashbacklar yig'indisi ham limit bilan solishtiriladi |
| Bitta odam bir necha akkaunt ochadi | Telefon va Telegram akkaunt takrorlanmaydi |
| Tovar qaytariladi, coin qoladi | 7 kun kutish, keyin qaytarilsa coin va ball ayiriladi |
| Promokodni terib topish | Bir ustaga daqiqada 5 ta urinish, kod kamida 8 belgi |

## 2.7. Qaytarish (vozvrat)

- Coin hali kutilayotgan bo'lsa, cashback bekor qilinadi yoki qaytgan summaga mos kamayadi.
- Coin ochilgan bo'lsa, ayirish yozuvi qo'shiladi. Eski yozuv o'chirilmaydi.
- Balans manfiy bo'lishi mumkin. Bunda usta sovg'a so'ray olmaydi, keyingi cashback qarzni yopadi.
- Ball kamayib bosqich tushsa, topshirilmagan bosqich sovg'asi bekor bo'ladi. Topshirilgan sovg'a ustada qoladi va bosqichga qayta yetganda ikkinchi marta berilmaydi.
- Yopilgan oy reytingi o'zgarmaydi. Ayirma joriy oyga yoziladi.

## 2.8. Sovg'alar

Ikki xil sovg'a bor:

| Tur | Qanday olinadi |
|---|---|
| Bosqich sovg'asi | Bosqichga yetganda bepul |
| Do'kon tovari | Coin evaziga |

Coin **naqd pulga yechilmaydi**, faqat do'kondagi tovarga almashtiriladi. Masalan, admin mikroto'lqinli pechga 900 000 coin narx qo'yadi, balansida shuncha coini bor usta uni oladi (narx misol uchun).

Admin nomi, rasmi, turi, narxi (coin), ombordagi soni va faolligini belgilaydi. Ombordagi son nolga tushsa, sovg'a do'konda "tugadi" bo'lib ko'rinadi. Bosqich sovg'asi tugasa, usta navbatda qoladi yoki admin taklif qilgan muqobilni oladi.

## 2.9. Promokodlar

| Tur | Misol | Ta'siri |
|---|---|---|
| Coin | `IRONEX50` | Darhol 50 000 coin |
| Foiz oshirish | `BAHOR2027` | Keyingi bitta zakazga +1% |
| Spin | `OMADLI1` | Ruletkada 1 ta qo'shimcha spin |

Sozlamalar: amal qilish muddati, umumiy foydalanish soni, bir ustaga necha marta, faqat yangi ustalarga yoki hammaga. Bir vaqtda ustada bitta foiz oshiruvchi promokod faol bo'ladi.

## 2.10. Ruletka

- Yangi usta tasdiqlangach **1 ta bepul spin** oladi, muddati 30 kun. Admin sonini va muddatini o'zgartiradi.
- Natijani **server** tanlaydi. Telefondagi g'ildirak faqat tayyor natijani ko'rsatadi.
- Har bir sektorda og'irlik (ehtimol) va qolgan son bor. Soni tugagan sovrin tanlovdan chiqadi.
- Admin ehtimollarni foizda ko'radi va saqlashdan oldin 1 spinning o'rtacha narxini ko'radi.
- Kamida bitta cheksiz sektor bo'lishi shart, aks holda g'ildirak faollashmaydi.
- Ehtimollar ustaga "Shartlar" oynasida ochiq ko'rsatiladi.

Boshlang'ich g'ildirak (misol):

| Sektor | Ehtimol | 1 spinga o'rtacha narxi |
|---|---:|---:|
| 5 000 coin | 45% | 2 250 |
| 10 000 coin | 28% | 2 800 |
| 25 000 coin | 15% | 3 750 |
| Yana 1 ta spin | 8% | qayta aylantirish |
| 100 000 coin | 3% | 3 000 |
| Asbob (300 000 so'm) | 1% | 3 000 |
| **Jami** | **100%** | **14 800** |

"Yana 1 ta spin" hisobga olinsa, bitta usta uchun o'rtacha xarajat 14 800 ÷ 0,92 ≈ 16 100 so'm. 100 ta yangi usta taxminan 1,6 mln so'm turadi.

> **Huquqiy tekshiruv kerak.** Lotereya va tavakkalchilikka asoslangan o'yinlar O'zbekistonda litsenziyalanadi ([VMQ 814-son, 2024-12-06](https://www.lex.uz/docs/-7257887)). Bu hujjatda bepul rag'batlantiruvchi ruletka haqida alohida qoida topmadik. Ishga tushirishdan oldin yuristdan tasdiq oling. Himoya sifatida spin hech qachon pulga yoki coinga sotilmaydi.

## 2.11. Reyting `[T-11]`

- Davr: kalendar oy, Toshkent vaqti bilan. Qo'shimcha ko'rinish: butun davr.
- Tartib: shu oyda ochilgan ball. Teng bo'lsa, shu ballga oldin yetgan usta yuqorida turadi.
- Usta birinchi 20 talikni, o'z o'rnini va oldingi o'ringacha qolgan ballni ko'radi.
- Boshqalarga ism, familiyaning bosh harfi, viloyat, bosqich va ball ko'rinadi. Telefon, coin va mijozlar ko'rinmaydi.
- Oy tugagach natija muzlatiladi. Birinchi 3 o'rin mukofotini admin belgilaydi.
