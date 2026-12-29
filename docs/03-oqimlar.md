# 3. Oqimlar: usta kirishidan sovg'agacha

| № | Oqim | Kim boshlaydi |
|---|---|---|
| 1 | [Ariza qoldirish](#31-ariza-qoldirish) | Usta |
| 2 | [Ariza holati](#32-ariza-holati) | Usta |
| 3 | [Invoice: operator tekshiruvi](#33-invoice-operator-tekshiruvi) | Operator |
| 4 | [Tizimga kirish](#34-tizimga-kirish) | Usta, xodim |
| 5 | [Yangi usta ruletkasi](#35-yangi-usta-ruletkasi) | Usta |
| 6 | [Saytdan so'rov va zakaz](#36-saytdan-sorov-va-zakaz) | Mijoz, operator |
| 7 | [Coin berish](#37-coin-berish) | Admin |
| 8 | [Bosqichning ko'tarilishi va tushishi](#38-bosqichning-kotarilishi-va-tushishi) | Tizim |
| 9 | [Sovg'ani olish](#39-sovgani-olish) | Usta, operator |
| 10 | [Promokod](#310-promokod) | Usta |
| 11 | [Reyting](#311-reyting) | Tizim |
| 12 | [Qaytarish va sozlamani o'zgartirish](#312-qaytarish-va-sozlamani-ozgartirish) | Operator, admin |

## 3.1. Ariza qoldirish

Forma maydonlari: ism, familiya, telefon (+998), viloyat, tajriba (yil), qanday tomlar qilgani, yoshi, brigadasi, oyiga nechta obyekt olishi, qayerlarda ishlashi, 1 m² narxi, kafolati, oxirgi 2 ta buyurtmachining telefoni, shaxsiy ma'lumotlarni qayta ishlashga rozilik. Bajargan ishlaridan 5 tagacha rasm yoki video qo'shsa bo'ladi.

```mermaid
flowchart TD
    A[Usta formani to'ldiradi] --> B[Server telefon formatini tekshiradi]
    B --> C{Shu raqamdan ochiq ariza bormi}
    C -->|Yo'q| D[Ariza Invoice ga tushadi]
    C -->|Bor| E[Birinchi ariza o'zgarmay qoladi]
    D --> G[Umumiy javob: ariza qabul qilindi]
    E --> G
```

Qadamlar:
1. Usta formani to'ldiradi. Parol o'ylab topmaydi: kabinetga keyin shu raqamga keladigan kod bilan kiradi.
2. Server telefonni `+998XXXXXXXXX` ko'rinishiga keltiradi.
3. Ariza shu zahoti adminkadagi Invoice ga tushadi.
4. Shu raqamdan ochiq ariza bo'lsa, ikkinchisi yozilmaydi: aks holda begona odam birovning arizasini o'zgartirib qo'yardi.

Tizim "bu raqam bor" deb aytmaydi, aks holda begona odam kim ro'yxatdan o'tganini tekshirib chiqishi mumkin.

## 3.2. Ariza holati

- Ariza yuborilgach usta o'z arizasining holatini ko'radigan sahifaga o'tadi: ko'rib chiqilmoqda, qabul qilindi yoki rad etildi (sababi bilan).
- Kod bilan kirmoqchi bo'lsa ham holat aytiladi: "Arizangiz hali ko'rib chiqilmoqda", rad etilgan sababi yoki "Bu raqam ro'yxatda yo'q". Bular faqat to'g'ri koddan keyin, ya'ni raqam egasining o'ziga aytiladi.

## 3.3. Invoice: operator tekshiruvi

Hamma arizalar bitta ro'yxatda turadi. Operator arizadagi javob va rasmlarni ko'radi, keyin qo'ng'iroq qilib ism, hudud va ishini so'raydi. Forma hududni so'ramaydi, viloyatni operator qabul qilayotganda tanlaydi. **"Raqam tasdiqlandi"** belgisi ikki yo'l bilan qo'yiladi: usta kod bilan kirib ko'rgan bo'lsa o'zi chiqadi, bo'lmasa operator gaplashgach qabul qilayotganda belgilaydi. Belgisiz ham qabul qilsa bo'ladi, lekin bu adminkada va jurnalda ko'rinib turadi.

```mermaid
stateDiagram-v2
    [*] --> Yangi: Ariza keldi
    Yangi --> Korilmoqda: Operator oldi
    Korilmoqda --> Yangi: Javob bermadi yoki operator qo'yib yubordi
    Korilmoqda --> Tasdiqlandi: Mos keldi
    Korilmoqda --> RadEtildi: Mos kelmadi
    Tasdiqlandi --> [*]
    RadEtildi --> [*]
```

1. Operator arizani "oladi". Shunda ikki operator bitta ustaga qo'ng'iroq qilmaydi. 15 daqiqa harakat bo'lmasa, ariza ro'yxatga qaytadi.
2. Usta javob bermasa, urinish soni yoziladi. Uch marta javob bo'lmasa, operator "aloqa yo'q" sababi bilan rad etishi mumkin.
3. Rad etishda sabab tanlash majburiy: usta emas, ma'lumot noto'g'ri, takroriy, aloqa yo'q, boshqa.
4. Tasdiqlanganda bitta tranzaksiyada yaratiladi: foydalanuvchi, usta profili (Bronza), bo'sh hamyon, 1 ta spin.
5. Usta shu paytdan telefoniga keladigan kod bilan kira oladi. Operator raqamni tuzatgan bo'lsa, tuzatilgan raqam bilan.
6. Rad etilgan usta qayta ariza bera oladi. Operator oldingi arizalarni ko'radi.

## 3.4. Tizimga kirish

**Usta** raqamini yozadi va bir martalik kod bilan kiradi. Birinchi yo'l SMS, ikkinchisi Telegram bot.

```mermaid
sequenceDiagram
    actor U as Usta
    participant S as Sayt
    participant A as Server
    participant T as SMS telefon (OTP Sender)
    participant B as Telegram bot
    U->>S: Raqamini yozadi
    S->>A: Kod so'raydi
    A->>T: SMS vazifasi
    T->>U: SMS: IRONEX saytiga kirish: AK482
    T->>A: Natija: ketdi, yetdi yoki xato
    alt SMS keldi
        U->>S: Koddagi 2 harf va 3 raqamni yozadi
    else SMS ketmadi yoki 2 daqiqada kelmadi
        S->>U: Bot havolasini ochadi
        U->>B: Kontaktni yuborish tugmasini bosadi
        B->>A: Kontakt raqami
        A->>B: Yangi kod
        B->>U: Kodni chatga yozadi
        U->>S: Kodni yozadi
    end
    S->>A: Kod
    A->>S: Kabinet ochiladi
```

- **SMS ni server emas, telefon yuboradi.** SIM kartali Android telefondagi OTP Sender ilovasi serverdan vazifa so'rab turadi ([6.7](06-api.md#67-sms-telefon-otp-sender)). U 60 soniya so'ramasa, "o'chiq" hisoblanadi va sayt darhol botni taklif qiladi.
- **Kod:** 2 ta katta harf (O va I yo'q) va 3 ta raqam. 3 daqiqa yashaydi, bir marta ishlaydi, 5 ta xatodan keyin bekor bo'ladi. Yangisi 60 soniyadan keyin so'raladi va eskisini bekor qiladi.
- **Limitlar:** bir raqamga soatiga 5 ta, bir manzilga 20 ta kod. Kuniga jami 200 ta SMS, bu son va SMS matni Sozlamalarda o'zgaradi. Kunlik son tugasa, kod Telegramdan beriladi.
- **SMS matni** qisqa va lotin harflarida bo'ladi. "Tasdiqlash kodi" deb yozilmaydi: sinovda Beeline bunday SMS ni o'tkazmagan.
- **Bot faqat o'z kontaktini qabul qiladi** va raqam saytda yozilgani bilan bir xil bo'lsa kod beradi, saytda kirish boshlanganidan 15 daqiqa ichida. Kodning 3 daqiqasi qaytadan boshlanadi, SMS dagi eski kod ishlamay qoladi.
- **Kodni usta saytga o'zi yozadi**, sayt kontaktdan keyin o'zi kirib ketmaydi. Aks holda birov ustaga bot havolasini yuborib, uning kabinetini o'z brauzerida ochib olardi.
- Kod har qanday raqamga yuboriladi: javobdan raqam ro'yxatda bor-yo'qligi bilinmaydi.
- Bloklangan usta kira olmaydi.

**Xodim** alohida sahifada telefon va parol bilan kiradi. Autentifikator ilovasi ulangan bo'lsa, undagi 6 xonali kod (TOTP) ham so'raladi. Xodim raqamiga kelgan SMS kod bilan kirib bo'lmaydi. 15 daqiqada bir raqamga 10 ta, bir manzilga 50 ta urinish.

## 3.5. Yangi usta ruletkasi

```mermaid
sequenceDiagram
    actor U as Usta
    participant W as Kabinet
    participant S as Server
    participant D as PostgreSQL
    U->>W: Aylantirish
    W->>S: Spin so'rovi, idempotency kaliti bilan
    S->>D: Spin huquqini va sovrin qoldig'ini qulflaydi
    alt Spin bor
        S->>S: Ehtimol bo'yicha sovrinni tanlaydi
        S->>D: Natija, spin sarfi va sovrin birga yoziladi
        S-->>W: Yutgan sektor
        W-->>U: G'ildirak shu sektorda to'xtaydi
    else Spin yo'q yoki muddati o'tgan
        S-->>W: Spin qolmagan
    end
```

- Internet uzilib qayta bosilsa, o'sha natija qaytadi, ikkinchi spin sarflanmaydi.
- Coin yutug'i darhol hamyonga tushadi. Buyum yutug'i sovg'a so'rovi sifatida ochiladi va [3.9](#39-sovgani-olish) bo'yicha topshiriladi.
- Tasodifiy son `secrets` moduli orqali olinadi. Har spin qaysi sozlama versiyasida bo'lgani saqlanadi, bahsda tekshirish mumkin.

## 3.6. Saytdan so'rov va zakaz

```mermaid
sequenceDiagram
    actor M as Mijoz
    participant S as Tizim
    actor O as Operator
    M->>S: 3D konfiguratorda "Hisoblash uchun ariza yuborish"
    S-->>O: Yangi so'rov
    O->>M: Qo'ng'iroq, hisob-kitob
    O->>S: Zakaz yaratadi
    O->>S: To'lov va bajarilganini belgilaydi
```

So'rovga mijoz tanlagan profil, rang va maydon ham yoziladi. Ofisga o'zi kelgan mijozga operator so'rovsiz ham zakaz ochadi. Zakazda usta tanlansa, zakaz to'liq to'lanib, bajarilgach unga coin o'zi yoziladi.

So'rov holatlari: yangi, bog'lanildi, zakaz berdi, bajarildi, yo'qotildi. "Zakaz berdi" va "bajarildi" zakazga qarab o'zi qo'yiladi.

Zakaz holatlari:

```mermaid
stateDiagram-v2
    [*] --> Qoralama
    Qoralama --> Tasdiqlangan: Mijoz rozi
    Tasdiqlangan --> Ishlabchiqarishda: Ish boshlandi
    Ishlabchiqarishda --> Bajarilgan: Topshirildi
    Qoralama --> BekorQilingan
    Tasdiqlangan --> BekorQilingan
    Ishlabchiqarishda --> BekorQilingan
    Bajarilgan --> Qaytarilgan: To'liq qaytarish
    Bajarilgan --> [*]
```

To'lov alohida yuritiladi: to'lanmagan, qisman, to'liq. Zakazning holati coinga ta'sir qilmaydi.

## 3.7. Coin berish

```mermaid
flowchart TD
    A[Admin ustani tanlaydi] --> B[Coin va sababni yozadi]
    B --> C{Manfiy son va balans yetmaydimi}
    C -->|Ha| X[Hech narsa yozilmaydi, xato ko'rsatiladi]
    C -->|Yo'q| J[Bitta tranzaksiya: coin, bosqich, jurnal]
    J --> K[Ustaga xabar, tarix va reyting]
```

- Qo'lda coinni faqat admin beradi, zakaz uchun coin o'zi yoziladi ([2.5](02-biznes-qoidalar.md#25-sorov-va-zakazlar)). Operator "Coin berish" tarixini ko'radi, lekin yozolmaydi.
- Qoidalar: [2.3](02-biznes-qoidalar.md#23-coin-berish). Adashilsa, yozuv o'chirilmaydi, manfiy son bilan tuzatiladi.
- Coin va bosqich **birga** yoziladi yoki hech biri yozilmaydi. Xabar yuborish keyin, alohida bajariladi.

## 3.8. Bosqichning ko'tarilishi va tushishi

```mermaid
flowchart TD
    A[Admin coin berdi] --> B[Oxirgi 90 kunda olingan coin]
    B --> C{Yuqori bosqichga yetdimi}
    C -->|Ha| D[Bosqich darhol ko'tariladi, ustaga xabar]
    C -->|Yo'q| E[Keyingi bosqichgacha qolgani ko'rsatiladi]
    F[Har kecha 00:10] --> G{Davrdagi coin joriy bosqichga yetadimi}
    G -->|Ha| H[O'zgarmaydi]
    G -->|Yo'q| I{Oxirgi tushganiga 30 kun bo'ldimi yoki hali tushmaganmi}
    I -->|Ha| J[Bitta bosqich pastga, ustaga xabar]
    I -->|Yo'q| H
```

Qoidalar: [2.2](02-biznes-qoidalar.md#22-bosqichlar-rang-t-2-t-4). Bosqich hech qanday imtiyoz bermaydi.

## 3.9. Sovg'ani olish

```mermaid
stateDiagram-v2
    [*] --> Ochilgan: Ruletka sovg'asi
    [*] --> Soralgan: Do'kondan coin evaziga
    Ochilgan --> Soralgan: Usta olaman dedi
    Soralgan --> Tasdiqlangan: Operator tasdiqladi
    Soralgan --> RadEtilgan: Sabab bilan
    Tasdiqlangan --> Tayyor: Sovg'a ofisda
    Tayyor --> Topshirilgan: Usta kodi tekshirildi
    Tasdiqlangan --> BekorQilingan
    Tayyor --> BekorQilingan
    Topshirilgan --> [*]
    RadEtilgan --> [*]
    BekorQilingan --> [*]
```

1. Usta sovg'ani tanlaydi va "Olish" ni bosadi. Do'kon sovg'asida coin **shu zahoti** yechiladi va ombordan 1 dona band qilinadi.
2. Operator so'rovni ko'radi, ombor va ustani tekshiradi, tasdiqlaydi.
3. Sovg'a tayyor bo'lganda ustaga manzil, ish vaqti va **6 xonali topshirish kodi** (QR bilan) boradi.
4. Usta ofisga keladi, kodni ko'rsatadi. Operator kodni kiritadi, sovg'a rasmini yuklashi mumkin.
5. Holat "Topshirilgan" bo'ladi, usta xabar oladi. Oqim shu yerda yakunlanadi.

Rad etilsa yoki bekor qilinsa, coin va ombordagi dona qaytadi. Bepul sovg'a (ruletka yoki oldin ochilgan bosqich sovg'asi) rad etilsa yoki bekor qilinsa, yana "Ochilgan" bo'ladi va usta uni qayta so'ray oladi. Tayyor sovg'a 30 kun olib ketilmasa, operatorga eslatma chiqadi, avtomatik bekor bo'lmaydi.

## 3.10. Promokod

```mermaid
flowchart TD
    A[Usta kodni kiritadi] --> B{Urinish limiti oshganmi}
    B -->|Ha| C[Birozdan keyin urinib ko'ring]
    B -->|Yo'q| D[Kod bosh harfga o'tkazilib qidiriladi]
    D --> E{Kod bor, faol va muddati o'tmaganmi}
    E -->|Yo'q| F[Kod yaroqsiz]
    E -->|Ha| G{Umumiy va shaxsiy limit bormi}
    G -->|Tugagan| H[Kod ishlatib bo'lingan]
    G -->|Bor| I{Kod turi}
    I -->|Coin| J[Hamyonga coin]
    I -->|Spin| L[Ruletkaga spin]
```

Oxirgi bitta foydalanish qolganda ikki usta bir vaqtda kiritsa, promokod qatori qulflanadi va faqat bittasi oladi.

## 3.11. Reyting

```mermaid
flowchart LR
    A[Admin bergan coin, PostgreSQL] --> B[Oylik yig'indi so'rovi]
    B --> C[Redis kesh, 60 soniya]
    C --> D[Usta: 20 talik va o'z o'rni]
    A --> E[Oy tugashi, 1-sana 00:05]
    E --> F[Natija muzlatiladi]
    F --> G[Admin mukofotni tasdiqlaydi]
```

- Haqiqiy manba har doim PostgreSQL. Redis o'chsa, reyting sekinroq, lekin to'g'ri ishlaydi.
- Raqobatni his qildirish uchun ustaga xabar boradi: "Sizni quvib o'tishdi" (kuniga ko'pi bilan 1 marta) va "3-o'ringacha 100 000 coin qoldi" (haftada 1 marta). Usta bularni o'chira oladi.

## 3.12. Qaytarish va sozlamani o'zgartirish

**Qaytarish:** operator so'rov yuboradi (summa, sabab, hujjat), Admin tasdiqlaydi. Summa savdodan ayiriladi, coin o'zgarmaydi ([2.7](02-biznes-qoidalar.md#27-qaytarish-vozvrat)).

**Sozlama:**

```mermaid
sequenceDiagram
    actor A as Admin
    participant S as Server
    participant D as PostgreSQL
    participant R as Redis
    A->>S: Oltin chegarasi 3 000 000 dan 2 500 000 ga
    S->>S: Chegaralarni tekshiradi
    S-->>A: Oynada eski va yangi qiymat
    A->>S: Tasdiqlayman
    S->>D: Yangi versiya va audit yozuvi
    S->>R: Eski keshni o'chiradi
    S-->>A: Ustalarning bosqichi darhol qayta hisoblanadi
```

Tekshiruvlar: bosqich chegaralari 0 dan boshlanib o'sib borishi, ruletka ehtimollari yig'indisi 100%.
