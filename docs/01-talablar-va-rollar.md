# 1. Talablar va rollar

## 1.1. Maqsad

- Usta mijoz olib kelishdan aniq va ko'rinadigan foyda oladi.
- IRONEX qaysi usta qancha savdo olib kelganini biladi.
- Admin foiz, bosqich, sovg'a, promokod va ruletkani dasturchisiz boshqaradi.

## 1.2. MVP chegarasi

| MVP ga kiradi | Keyinga qoladi |
|---|---|
| Ariza formasi, Telegram yoki telefon orqali | 3D uy modellari |
| Invoice bo'limi va operator tasdig'i | Mahsulot katalogini mijozlarga ochish |
| Mijoz (lead) va zakazlarni yuritish | 1C yoki CRM integratsiyasi `[T-14]` |
| Cashback, coin, ball, bosqichlar | Mobil ilova (App Store, Google Play) |
| Sovg'alar, promokod, ruletka, reyting | Onlayn to'lov |
| Telegram va SMS xabarlari | Rus tili `[T-13]` |
| Audit jurnali va oddiy hisobotlar | Ustalar jamoasi bo'yicha guruh reytingi |

Coinni naqd pulga yechish loyihaga kirmaydi: coin faqat tovarga almashtiriladi.

## 1.3. Rollar

**Usta.** Telefonidan foydalanadi. Mijoz yozdiradi, coin va ballini ko'radi, ruletka aylantiradi, sovg'a so'raydi. Faqat o'z ma'lumotini ko'radi, reytingdan tashqari.

**Operator (Marketing).** Kundalik ishni yuritadi: Invoice dagi arizalar, mijozlar, zakazlar, sovg'a topshirish.

**Admin.** Operator qila oladigan hamma ishni qiladi, bundan tashqari qoidalarni belgilaydi va xodimlarni boshqaradi.

### Ruxsatlar

| Amal | Usta | Operator | Admin |
|---|:---:|:---:|:---:|
| O'z balansi, tarixi va bosqichini ko'rish | ✅ | | |
| Mijoz yozdirish | ✅ | ✅ | ✅ |
| Promokod kiritish, ruletka aylantirish | ✅ | | |
| Reytingni ko'rish | ✅ | ✅ | ✅ |
| Arizani tasdiqlash yoki rad etish | | ✅ | ✅ |
| Zakaz yaratish va holatini o'zgartirish | | ✅ | ✅ |
| Limitdan katta cashbackni tasdiqlash `[T-12]` | | | ✅ |
| Qaytarishni (vozvrat) rasmiylashtirish | | so'rov yuboradi | ✅ |
| Sovg'a so'rovini tasdiqlash va topshirish | | ✅ | ✅ |
| Foiz, bosqich, sovg'a, promokod, ruletkani sozlash | | ko'radi | ✅ |
| Coinni qo'lda tuzatish (sabab yozish majburiy) | | | ✅ |
| Ustani bloklash | | | ✅ |
| Xodim qo'shish, audit jurnalini ko'rish | | | ✅ |

Har bir ruxsat serverda tekshiriladi. Tugmani interfeysda yashirish himoya hisoblanmaydi.

## 1.4. Ekranlar

**Ochiq qism**
1. Landing: dastur nima beradi, "Usta bo'lib qo'shilish" tugmasi
2. Ariza formasi
3. Ariza holati (kutilmoqda, tasdiqlandi, rad etildi)
4. Kirish

**Usta kabineti** (telefon uchun)
1. Bosh sahifa: coin, ball, bosqich, keyingi bosqichgacha qolgan masofa
2. Mijozlarim: yangi mijoz yozdirish va holati
3. Tarix: coin kirim-chiqimi
4. Sovg'alar: bosqich sovg'alari va coin do'koni
5. Ruletka
6. Promokod
7. Reyting
8. Profil: ma'lumotlar, Telegramni ulash, referal kod

**Adminka** (kompyuter uchun)
1. Bosh panel: kutilayotgan ishlar va oy ko'rsatkichlari
2. Invoice (arizalar)
3. Ustalar
4. Mijozlar
5. Zakazlar
6. Cashback tasdiqlari
7. Sovg'a so'rovlari
8. Sozlamalar: foiz va bosqichlar, sovg'alar, promokodlar, ruletka
9. Reyting
10. Xodimlar va audit (faqat Admin)

> "Invoice" so'zi interfeysda ustalar arizasi bo'limini bildiradi. Bazada bu jadval `application` deb ataladi, keyin haqiqiy to'lov invoice lari qo'shilsa adashmaslik uchun.

## 1.5. Texnik talablar

| Talab | Mezon |
|---|---|
| Pul aniqligi | Coin yo'qolmaydi va ikki marta yozilmaydi. Har bir o'zgarishning manbasi bor |
| Tezlik | Usta sahifalari o'rtacha 4G da 3 soniya ichida ochiladi |
| Qurilma | Eng kichik ekran 360 px, quyosh ostida o'qiladigan kontrast |
| Mavjudlik | Telegram yoki SMS ishlamay qolsa ham zakaz va cashback to'xtamaydi |
| Zaxira | Baza har kuni nusxalanadi, tiklash har oy sinab ko'riladi |
| Kuzatuv | Admin va operatorning har bir muhim amali audit jurnalida qoladi |
