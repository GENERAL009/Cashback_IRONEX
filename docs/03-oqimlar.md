# 3. Oqimlar: usta kirishidan sovg'agacha

| № | Oqim | Kim boshlaydi |
|---|---|---|
| 1 | [Ariza qoldirish](#31-ariza-qoldirish) | Usta |
| 2 | [Telegram orqali tasdiqlash](#32-telegram-orqali-tasdiqlash) | Usta |
| 3 | [Invoice: operator tekshiruvi](#33-invoice-operator-tekshiruvi) | Operator |
| 4 | [Tizimga kirish](#34-tizimga-kirish) | Usta, xodim |
| 5 | [Yangi usta ruletkasi](#35-yangi-usta-ruletkasi) | Usta |
| 6 | [Mijoz olib kelish va zakaz](#36-mijoz-olib-kelish-va-zakaz) | Usta, operator |
| 7 | [Cashback yozilishi](#37-cashback-yozilishi) | Tizim |
| 8 | [Bosqich va sovg'a ochilishi](#38-bosqich-va-sovga-ochilishi) | Tizim |
| 9 | [Sovg'ani olish](#39-sovgani-olish) | Usta, operator |
| 10 | [Promokod](#310-promokod) | Usta |
| 11 | [Reyting](#311-reyting) | Tizim |
| 12 | [Qaytarish va sozlamani o'zgartirish](#312-qaytarish-va-sozlamani-ozgartirish) | Operator, admin |

## 3.1. Ariza qoldirish

Forma maydonlari: ism, familiya, telefon (+998), viloyat, tuman (ixtiyoriy), tajriba (yil), nima ish qiladi (profnastil, tom, devor, boshqa), shaxsiy ma'lumotlarni qayta ishlashga rozilik.

```mermaid
flowchart TD
    A[Usta formani to'ldiradi] --> B[Server telefon formatini tekshiradi]
    B --> C{Bu telefon tizimda bormi}
    C -->|Ha| D[Umumiy javob: ariza qabul qilindi. Mavjud raqamga xabar boradi]
    C -->|Yo'q| E{Usta qaysi tugmani bosdi}
    E -->|Telegram orqali tasdiqlash| F[Ariza: Telegram kutilmoqda]
    E -->|Telefon raqam qoldirish| G[Invoice ga tushadi, belgi: Telefon]
    F --> H{30 daqiqada tasdiqladimi}
    H -->|Ha| I[Invoice ga tushadi, belgi: Telegram tasdiqlangan]
    H -->|Yo'q| G
```

Qadamlar:
1. Usta formani to'ldiradi va ikki tugmadan birini bosadi: **"Telegram orqali tasdiqlash"** (tavsiya etilgan, tezroq) yoki **"Telefon raqamimni qoldirish"**.
2. Server telefonni `+998XXXXXXXXX` ko'rinishiga keltiradi.
3. Usta Telegramni boshlab, tasdiqlamay chiqib ketsa ham ariza yo'qolmaydi. 30 daqiqadan keyin telefon arizasi sifatida Invoice ga o'tadi `[T-9]`.
4. Usta ariza holatini ko'rish uchun maxsus havola oladi.

Tizim "bu raqam bor" deb aytmaydi, aks holda begona odam kim ro'yxatdan o'tganini tekshirib chiqishi mumkin.

## 3.2. Telegram orqali tasdiqlash

```mermaid
sequenceDiagram
    actor U as Usta
    participant W as Sayt
    participant S as Server
    participant T as Telegram bot
    U->>W: Telegram orqali tasdiqlash
    W->>S: Ariza ma'lumotlari
    S->>S: Bir martalik token yaratadi, 30 daqiqa
    S-->>W: Bot havolasi
    W-->>U: Telegram ochiladi
    U->>T: Start tugmasi, token bilan
    T->>S: Token tekshiriladi
    T-->>U: Raqamni yuborish tugmasi
    U->>T: Kontaktini yuboradi
    T->>S: Kontakt va Telegram ID
    S->>S: Kontakt egasi va raqamni solishtiradi
    alt Raqam mos keldi
        S->>S: Ariza Invoice ga, belgi Telegram tasdiqlangan
        T-->>U: Arizangiz qabul qilindi
    else Raqam boshqa
        S->>S: Ariza Invoice ga, belgi Raqam mos emas
        T-->>U: Operator siz bilan bog'lanadi
    end
```

Texnik qoidalar:
- Havola ko'rinishi: `https://t.me/<bot>?start=<token>`. Telegram bu parametrda faqat `A-Z a-z 0-9 _ -` va ko'pi bilan 64 belgini qabul qiladi ([manba](https://core.telegram.org/bots/features)). Shuning uchun ariza ma'lumoti emas, faqat tasodifiy token yuboriladi.
- Bazada tokenning o'zi emas, xeshi saqlanadi. Token bir marta ishlaydi.
- `contact.user_id` xabar yuborgan odamning ID siga teng bo'lishi shart. Aks holda usta boshqa odamning kontaktini yuborgan bo'lishi mumkin. Bu maydon ixtiyoriy, kelmasa ham rad etiladi.
- Bitta Telegram akkaunt faqat bitta ustaga ulanadi.
- Havola muddati o'tgan bo'lsa ham bot raqamni so'raydi. Raqam ko'rib chiqilmagan arizaga mos kelsa, uning belgisi "Telegram tasdiqlangan" ga yangilanadi.
- Raqam allaqachon tasdiqlangan ustaniki bo'lsa, bot unga kabinetga kirish havolasini beradi ([3.4](#34-tizimga-kirish)).
- Havola haqiqiymi yoki yo'qmi, bot aytmaydi. Aks holda birovning raqami bilan ariza qoldirib, uning tizimda borligini bilib olish mumkin bo'lardi.

## 3.3. Invoice: operator tekshiruvi

Ikkala yo'ldan kelgan arizalar bitta ro'yxatda turadi va belgisi bilan farqlanadi.

| Belgi | Operator nima qiladi |
|---|---|
| ✅ Telegram tasdiqlangan | Ma'lumotni o'qiydi, mos bo'lsa tasdiqlaydi. Qo'ng'iroq shart emas |
| 📞 Telefon | Qo'ng'iroq qilib ism, hudud va ishini so'raydi |
| ⚠️ Raqam mos emas | Ikkala raqamni ko'radi, qo'ng'iroq qilib aniqlaydi |

```mermaid
stateDiagram-v2
    [*] --> TelegramKutilmoqda: Telegram tanlandi
    [*] --> Yangi: Telefon tanlandi
    TelegramKutilmoqda --> Yangi: Tasdiqlandi yoki 30 daqiqa o'tdi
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
4. Tasdiqlanganda bitta tranzaksiyada yaratiladi: foydalanuvchi, usta profili (Bronza), bo'sh hamyon, referal kod, 1 ta spin.
5. Ustaga xabar boradi: Telegram ulangan bo'lsa bot orqali, bo'lmasa SMS.
6. Rad etilgan usta qayta ariza bera oladi. Operator oldingi arizalarni ko'radi.

## 3.4. Tizimga kirish

Usta Telegram bot orqali kiradi. SMS kod keyinga qoldirilgan `[T-10]`.

```mermaid
sequenceDiagram
    actor U as Usta
    participant W as Sayt
    participant T as Telegram bot
    participant S as Server
    U->>W: Telegram orqali kirish
    W-->>U: Bot ochiladi (havola hammaga bir xil)
    U->>T: Start tugmasi
    alt Telegram ulanmagan
        T-->>U: Raqamni yuborish tugmasi
        U->>T: Kontaktini yuboradi
        T->>S: Kontakt egasi va raqamni tekshiradi, Telegramni ulaydi
    end
    S-->>T: Bir martalik havola, 5 daqiqa
    T-->>U: Kabinetga kirish tugmasi
    U->>W: Havola ochiladi
    W->>S: Token tekshiriladi
    S-->>W: Sessiya, kabinet ochiladi
```

- Saytdagi havolada brauzerga bog'liq hech narsa yo'q, sessiya faqat bot bergan havola ochilgan brauzerda boshlanadi. Shuning uchun birov saytdagi havolani ustaga yuborsa, usta kontaktini bergan taqdirda ham begona brauzer kabinetga kirmaydi.
- Kirish havolasi 5 daqiqa va bir marta ishlaydi. Token manzilning `#` qismida turadi: server logiga va havola ko'rinishini yuklaydigan Telegram serveriga tushmaydi. Bazada saqlanmaydi, keshda faqat xeshi turadi.
- Telegrami ulangan ustadan raqam qayta so'ralmaydi: `/start` yoki `/kirish` ning o'zi yetarli.
- Bloklangan ustaga havola berilmaydi. Ro'yxatda yo'q raqam egasiga ariza sahifasi taklif qilinadi.
- **Boshqa qurilmada kirish** (masalan, Telegram telefonda, sayt kompyuterda): usta saytda raqamini yozadi, 6 xonali kod botga keladi. Kod 5 daqiqa yashaydi, 5 ta urinish. Bir raqamga daqiqada 1 ta, soatda 5 ta kod. Javob raqam tizimda bo'lmasa ham bir xil.
- SMS provayder `[T-10]`: hozircha ulanmaydi. Kerak bo'lsa, nomzodlar Eskiz va Play Mobile. Ungacha Telegrami ulanmagan ustaga SMS bormaydi.
- Lokal muhitda (`DEBUG=True`) kod javobning o'zida ham qaytadi, namuna ustalar bilan shunday kiriladi. Serverda bu maydon doim bo'sh.
- Admin va operator login, parol va autentifikator ilovasidagi kod (TOTP) bilan kiradi.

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

## 3.6. Mijoz olib kelish va zakaz

```mermaid
sequenceDiagram
    actor U as Usta
    participant S as Tizim
    actor O as Operator
    actor M as Mijoz
    U->>S: Mijoz ismi, telefoni, nima kerakligi
    S->>S: Mijoz boshqa ustaga biriktirilganmi
    alt Band
        S-->>U: Bu mijoz allaqachon ro'yxatda
    else Bo'sh
        S->>S: Ustaga 180 kunga biriktiradi
        S-->>O: Yangi mijoz keldi
        O->>M: Qo'ng'iroq, hisob-kitob
        O->>S: Zakaz yaratadi
        S-->>U: Mijozingiz zakaz berdi
        O->>S: To'lov va bajarilganini belgilaydi
        S-->>U: Cashback kutilmoqda
    end
```

Boshqa kirish yo'li: mijoz o'zi kelib ustaning **referal kodini** aytadi, operator zakazda ustani tanlaydi.

Uchinchi yo'l: 3D konfiguratordagi "Zakaz qoldirish". Bunda usta bo'lmaydi, mijoz yozuviga tanlangan profil, rang va maydon saqlanadi.

Mijoz yozuvi holatlari: yangi, bog'lanildi, zakaz berdi, bajarildi, yo'qotildi. "Zakaz berdi" va "bajarildi" zakazga qarab o'zi qo'yiladi.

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

To'lov alohida yuritiladi: to'lanmagan, qisman, to'liq. Cashback faqat **Bajarilgan** va **to'liq to'langan** ikkalasi bajarilganda boshlanadi, qaysi biri oldin bo'lishining ahamiyati yo'q.

## 3.7. Cashback yozilishi

```mermaid
flowchart TD
    A[Zakaz bajarildi va to'liq to'landi] --> B[Foiz aniqlanadi va nusxalanadi]
    B --> C[Coin va ball hisoblanadi]
    C --> D{Limitdan katta yoki shubhalimi}
    D -->|Ha| E[Admin tasdig'ini kutadi]
    E -->|Rad etildi| X[Cashback bekor, sabab yoziladi]
    E -->|Tasdiqladi| F
    D -->|Yo'q| F[Kutilmoqda, 7 kun]
    F --> G{Mijoz qaytardimi}
    G -->|To'liq| X
    G -->|Qisman| H[Coin va ball mos kamayadi]
    H --> I
    G -->|Yo'q| I[Muddat tugadi]
    I --> J[Bitta tranzaksiya: coin, ball, bosqich, sovg'a]
    J --> K[Xabar va reyting yangilanishi]
```

- 7 kun zakaz bajarilib, to'liq to'langan kundan sanaladi. Admin kechroq tasdiqlasa, qolgan kun kutiladi.
- Muddati kelgan cashbacklarni soatlik fon vazifasi ochadi. U ikki marta ishga tushsa ham coin bir marta yoziladi, chunki har yozuvning takrorlanmas kaliti bor.
- Coin, ball, bosqich va sovg'a **birga** yoziladi yoki hech biri yozilmaydi. Xabar yuborish keyin, alohida bajariladi.

## 3.8. Bosqich va sovg'a ochilishi

```mermaid
flowchart LR
    A[Yangi ball yozildi] --> B[Umumiy ball hisoblanadi]
    B --> C{Keyingi chegaraga yetdimi}
    C -->|Yo'q| D[Progress chizig'i siljiydi]
    C -->|Ha| E[Bosqich ko'tariladi]
    E --> F[O'tilgan har bosqich sovg'asi ochiladi]
    F --> G[Keyingi zakaz yangi foizda]
    F --> H[Ustaga tabrik xabari]
```

Bitta bosqich sovg'asi bitta ustaga faqat bir marta ochiladi. Buni bazadagi takrorlanmaslik cheklovi kafolatlaydi.

## 3.9. Sovg'ani olish

```mermaid
stateDiagram-v2
    [*] --> Ochilgan: Bosqich yoki ruletka sovg'asi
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

Rad etilsa yoki bekor qilinsa, coin va ombordagi dona qaytadi. Bepul sovg'a (bosqich, ruletka) rad etilsa yoki bekor qilinsa, yana "Ochilgan" bo'ladi va usta uni qayta so'ray oladi. Bosqich tushib ketsagina u bekor bo'ladi. Tayyor sovg'a 30 kun olib ketilmasa, operatorga eslatma chiqadi, avtomatik bekor bo'lmaydi.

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
    I -->|Foiz| K[Keyingi zakazga biriktiriladi]
    I -->|Spin| L[Ruletkaga spin]
```

Oxirgi bitta foydalanish qolganda ikki usta bir vaqtda kiritsa, promokod qatori qulflanadi va faqat bittasi oladi. Foiz oshiruvchi kod birinchi yaratilgan cashbackda sarflanadi. O'sha zakaz qaytarilsa, kod tiklanmaydi.

## 3.11. Reyting

```mermaid
flowchart LR
    A[Ball yozuvlari, PostgreSQL] --> B[Oylik yig'indi so'rovi]
    B --> C[Redis kesh, 60 soniya]
    C --> D[Usta: 20 talik va o'z o'rni]
    A --> E[Oy tugashi, 1-sana 00:05]
    E --> F[Natija muzlatiladi]
    F --> G[Admin mukofotni tasdiqlaydi]
```

- Haqiqiy manba har doim PostgreSQL. Redis o'chsa, reyting sekinroq, lekin to'g'ri ishlaydi.
- Raqobatni his qildirish uchun ustaga xabar boradi: "Sizni quvib o'tishdi" (kuniga ko'pi bilan 1 marta) va "3-o'ringacha 400 ball qoldi" (haftada 1 marta). Usta bularni o'chira oladi.

## 3.12. Qaytarish va sozlamani o'zgartirish

**Qaytarish:** operator so'rov yuboradi (summa, sabab, hujjat), Admin tasdiqlaydi. Tizim coin va ballni [2.7 qoidasi](02-biznes-qoidalar.md#27-qaytarish-vozvrat) bo'yicha ayiradi va ustaga sababini yozadi.

**Sozlama:**

```mermaid
sequenceDiagram
    actor A as Admin
    participant S as Server
    participant D as PostgreSQL
    participant R as Redis
    A->>S: Oltin foizi 3% dan 3,5% ga
    S->>S: Chegaralarni tekshiradi
    S-->>A: Oldindan ko'rish, kimlarga ta'sir qiladi
    A->>S: Tasdiqlayman
    S->>D: Yangi versiya va audit yozuvi
    S->>R: Eski keshni o'chiradi
    S-->>A: Yangi cashbacklarga amal qiladi
```

Tekshiruvlar: foiz 0 dan umumiy maksimumgacha, bosqich chegaralari o'sib borishi, ruletka ehtimollari yig'indisi 100%.
