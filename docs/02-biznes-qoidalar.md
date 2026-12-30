# 2. Biznes qoidalari

Bu fayldagi barcha raqamlar boshlang'ich qiymat. Admin ularni adminkadan o'zgartiradi.

## 2.1. Coin

Coin bitta: usta uni sovg'aga almashtiradi, bosqich va reyting ham shu coindan hisoblanadi `[T-3]`.

| Qayerdan keladi | Do'konda sarflanadimi | Bosqich va reytingga qo'shiladimi |
|---|---|---|
| Zakaz uchun avtomatik yoki admin beradi | Ha | **Ha** |
| Promokod, ruletka, reyting mukofoti | Ha | Yo'q |

Shunday qilinganining sababi: coin sarflagan usta orqaga tushmaydi, promokod yoki ruletkadan yutgan usta esa haqiqiy ishsiz oldinga chiqmaydi. Admin qaytarib olgan coin bosqich va reytingdan ham ayiriladi.

## 2.2. Bosqichlar (rang) `[T-2] [T-4]`

Bosqich faqat **ko'rinish**: foiz, sovg'a yoki boshqa imtiyoz bermaydi. U ustaning oxirgi 90 kunda korxonadan olgan coiniga qaraydi.

| Bosqich | 90 kunda olingan coin |
|---|---:|
| Bronza | 0 dan |
| Kumush | 1 000 000 dan |
| Oltin | 3 000 000 dan |
| Platina | 6 000 000 dan |

- Coin olinganda bosqich **darhol** ko'tariladi.
- Davrdagi coin chegaradan kamayib qolsa, bosqich **bitta** pastga tushadi. Coin baribir kelmasa, keyingisiga yana 30 kundan keyin tushadi. Tushishni server har kecha tekshiradi.
- Coinni sarflash bosqichga ta'sir qilmaydi.
- Admin adashib bergan coinni qaytarib olsa, o'sha coin bergan bosqich ham darhol qaytadi.
- Usta kabinetda ko'radi: davrdagi coini, keyingi bosqichgacha qolgani va boshqa coin bo'lmasa qaysi kuni qaysi bosqichga tushishi.
- Admin chegaralarni, davrni (90 kun) va tushish oralig'ini (30 kun) o'zgartiradi. Chegara yoki davr o'zgarsa, hammaning bosqichi darhol qayta hisoblanadi, xabar yuborilmaydi.

Bosqich sovg'asi endi berilmaydi. Oldin ochilgan sovg'alar ustada qoladi va oldingidek topshiriladi.

### Misol

Jasur usta yanvarda 1 200 000 coin oldi va Kumushga chiqdi. Boshqa coin olmasa, aprel oyida, 90 kun o'tgach, Bronzaga tushadi. Shu paytgacha yana coin olsa, Kumushda qoladi.

## 2.3. Coin berish

Coin ikki yo'l bilan beriladi: zakaz uchun [avtomatik](#25-sorov-va-zakazlar) yoki qo'lda. Qo'lda berishda **admin ustani o'zi tanlaydi** va quyidagilarni yozadi.

| Maydon | Qoida |
|---|---|
| Coin | Butun son, 0 emas. Manfiy son tuzatish uchun |
| Sabab | Majburiy, kamida 3 belgi. Usta ham uni ko'radi |

- Operator qo'lda coin bera olmaydi, faqat tarixni ko'radi. Tekshiruv serverda.
- Coin va bosqich birga yoziladi yoki hech biri yozilmaydi. Usta darhol xabar oladi.
- Har bir berish tarixda qoladi: kim, kimga, qachon, qancha, nima uchun. Yozuvni o'zgartirib yoki o'chirib bo'lmaydi, buni bazaning o'zi to'xtatadi.
- **Adashganda** admin o'sha ustaga manfiy son yozadi. Balans 0 dan pastga tushmaydi: usta coinni sarflab bo'lgan bo'lsa, faqat qolgani qaytarib olinadi.
- Tugma ikki marta bosilsa yoki internet uzilib qayta yuborilsa, coin bir marta yoziladi.

## 2.4. Mahsulot foizi

"Sozlamalar → Mahsulotlar" da admin har mahsulotga foiz yozadi (boshlang'ich qiymat 0%). Zakaz uchun coin shu foizdan hisoblanadi. Admin qo'lda coin berishda ham mahsulot va savdo summasini kiritsa, coin shu foizdan hisoblanadi: 10 000 000 so'm × 2,5% = 250 000 coin, kasr tashlab yuboriladi. Admin chiqqan sonni o'zgartirishi mumkin.

Foiz o'zgarsa, oldin berilgan coin o'zgarmaydi. Mahsulot nomi ham shu yerda o'zgaradi va eski zakazlarda ham yangi nom ko'rinadi.

## 2.5. So'rov va zakazlar

- 3D konfigurator narx ko'rsatmaydi, faqat mahsulotlar sonini. "Hisoblash uchun ariza yuborish" adminkadagi "So'rovlar" ga tushadi. Operator so'rovni ochsa, mijozning uyi 3D tahrirlagichda chiqadi. Uyni so'rovsiz ham noldan chizish mumkin.
- Saytdagi konfigurator vaqtincha yopiq. Adminkadagi tahrirlagichda uy va detallar tanlanadi, profnastil hisobi va narxlar vaqtincha yo'q: zakaz "Oddiy zakaz" bilan yaratiladi.
- Xodim zakazda ustani tanlaydi (ixtiyoriy) va zakaz yopilguncha almashtira oladi.
- Zakaz **100% to'langan va bajarilgan** bo'lsa, coin ustaga darhol o'zi yoziladi. Ikki shartdan qaysi biri oxirgi bajarilsa, o'shanda.
- Har qator summasi o'z mahsuloti foiziga ko'paytiriladi, kasr tashlanadi. Yetkazish va o'rnatish hisobga kirmaydi. Foiz coin yozilgan paytdagisi olinadi va zakazda saqlanadi.
- Usta tanlanmagan yoki bekor qilingan zakaz coin bermaydi.
- Usta mijoz yozdirmaydi, referal kod yo'q.

## 2.6. Suiiste'moldan himoya

| Xavf | Chora |
|---|---|
| Xodim tanishiga coin yozadi | Qo'lda faqat admin beradi, sabab majburiy. Zakaz uchun coin to'liq to'lov va hujjat raqamisiz yozilmaydi. Har yozuv tarixda va audit jurnalida |
| Birov boshqa odamning raqami bilan ariza qoldiradi | Operator qo'ng'iroq qilib tekshiradi, adminkada raqam "tasdiqlanmagan" deb turadi. Bitta raqam bitta usta |
| Birov ustaning raqami bilan uning kabinetiga kiradi | Kirish kodi faqat raqam egasining o'ziga boradi: SMS bilan yoki uning Telegram chatiga |
| Kodni yoki parolni terib topish | Bitta kodga 5 ta urinish, kod 3 daqiqa yashaydi. Parolga ham urinishlar cheklangan |
| Birov SMS larni behuda sarflaydi | Bir raqamga soatiga 5 ta, bir manzilga 20 ta kod. Kunlik SMS soni sozlamada, tugasa kod Telegramdan beriladi |
| Promokodni terib topish | Bir ustaga daqiqada 5 ta urinish, kod kamida 8 belgi |

## 2.7. Qaytarish (vozvrat)

- Admin qaytarishni tasdiqlasa, summa savdodan ayiriladi va zakaz uchun berilgan coin ham mos kamayadi. Foiz coin berilgan paytdagisi olinadi.
- Balans manfiy bo'lmaydi: usta coinni sarflab bo'lgan bo'lsa, faqat qolgani qaytarib olinadi.
- Shu savdo uchun coin qo'lda berilgan bo'lsa, admin uni [2.3](#23-coin-berish) bo'yicha manfiy son bilan o'zi tuzatadi.
- Yopilgan oy reytingi o'zgarmaydi. Coin tuzatilsa, ayirma joriy oyga yoziladi.

## 2.8. Sovg'alar

Ikki xil sovg'a bor:

| Tur | Qanday olinadi |
|---|---|
| Ruletka sovg'asi | Ruletkada yutilganda bepul |
| Do'kon tovari | Coin evaziga |

Coin **naqd pulga yechilmaydi**, faqat do'kondagi tovarga almashtiriladi. Masalan, admin mikroto'lqinli pechga 900 000 coin narx qo'yadi, balansida shuncha coini bor usta uni oladi (narx misol uchun).

Admin nomi, rasmi, turi, narxi (coin), ombordagi soni va faolligini belgilaydi. Ombordagi son nolga tushsa, sovg'a do'konda "tugadi" bo'lib ko'rinadi. Bepul sovg'a tugasa, usta navbatda qoladi yoki admin taklif qilgan muqobilni oladi.

## 2.9. Promokodlar

| Tur | Misol | Ta'siri |
|---|---|---|
| Coin | `IRONEX50` | Darhol 50 000 coin |
| Spin | `OMADLI1` | Ruletkada 1 ta qo'shimcha spin |

Sozlamalar: amal qilish muddati, umumiy foydalanish soni, bir ustaga necha marta, faqat yangi ustalarga yoki hammaga.

Admin promokodlarni **butunlay o'chirib qo'yishi** mumkin: ustaga bo'lim ko'rinmaydi va server kod qabul qilmaydi. Kodlar saqlanadi, qayta yoqilsa ishlayveradi.

## 2.10. Ruletka

- Yangi usta tasdiqlangach **1 ta bepul spin** oladi, muddati 30 kun. Admin sonini va muddatini o'zgartiradi.
- Natijani **server** tanlaydi. Telefondagi g'ildirak faqat tayyor natijani ko'rsatadi.
- Har bir sektorda og'irlik (ehtimol) va qolgan son bor. Soni tugagan sovrin tanlovdan chiqadi.
- Admin ehtimollarni foizda ko'radi va saqlashdan oldin 1 spinning o'rtacha narxini ko'radi.
- Kamida bitta cheksiz sektor bo'lishi shart, aks holda g'ildirak faollashmaydi.
- Ehtimollar ustaga "Shartlar" oynasida ochiq ko'rsatiladi.
- Admin ruletkani **butunlay o'chirib qo'yishi** mumkin: ustaga ko'rinmaydi va aylantirib bo'lmaydi. O'chiq paytda:
  - ustalarning spinlari saqlanadi, o'chiq turgan vaqt ularning muddatiga qo'shiladi;
  - yangi ustaga spin berilmaydi, keyin yoqilganda ham qo'shib berilmaydi;
  - spin beradigan promokod qabul qilinmaydi va sarflanmaydi;
  - oldin yutilgan coin va sovg'alar ustada qoladi.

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
- Tartib: shu oyda korxonadan olingan coin. Teng bo'lsa, shunga oldin yetgan usta yuqorida turadi.
- Usta birinchi 20 talikni, o'z o'rnini va oldingi o'ringacha qolgan coinni ko'radi.
- Boshqalarga ism, familiyaning bosh harfi, viloyat, bosqich va shu davrda olgan coini ko'rinadi. Telefon va balans ko'rinmaydi.
- Oy tugagach natija muzlatiladi. Birinchi 3 o'rin mukofotini admin belgilaydi.
