# 1. Talablar va rollar

## 1.1. Maqsad

- Korxona yaxshi ishlagan ustani coin bilan taqdirlaydi, usta undan aniq va ko'rinadigan foyda oladi.
- Kimga, qachon, qancha va nima uchun coin berilgani tarixda qoladi.
- Admin bosqich, sovg'a, promokod va ruletkani dasturchisiz boshqaradi.

## 1.2. MVP chegarasi

| MVP ga kiradi | Keyinga qoladi |
|---|---|
| Ariza formasi, SMS yoki Telegram kod bilan kirish | 3D uy modellari |
| Invoice bo'limi va operator tasdig'i | Mahsulot katalogini mijozlarga ochish |
| Saytdan kelgan so'rovlar va zakazlarni yuritish | 1C yoki CRM integratsiyasi `[T-14]` |
| Coin berish, bosqichlar | Mobil ilova (App Store, Google Play) |
| Sovg'alar, promokod, ruletka, reyting | Onlayn to'lov |
| Kabinetdagi xabarlar | Rus tili `[T-13]` |
| Audit jurnali va oddiy hisobotlar | Ustalar jamoasi bo'yicha guruh reytingi |

Coinni naqd pulga yechish loyihaga kirmaydi: coin faqat tovarga almashtiriladi.

## 1.3. Rollar

**Usta.** Telefonidan foydalanadi. Coinini va bosqichini ko'radi, ruletka aylantiradi, sovg'a so'raydi. Faqat o'z ma'lumotini ko'radi, reytingdan tashqari.

**Operator (Marketing).** Kundalik ishni yuritadi: Invoice dagi arizalar, saytdan kelgan so'rovlar, zakazlar, sovg'a topshirish.

**Admin.** Operator qila oladigan hamma ishni qiladi, bundan tashqari ustalarga coin beradi, qoidalarni belgilaydi va xodimlarni boshqaradi.

### Ruxsatlar

| Amal | Usta | Operator | Admin |
|---|:---:|:---:|:---:|
| O'z balansi, tarixi va bosqichini ko'rish | ✅ | | |
| Promokod kiritish, ruletka aylantirish | ✅ | | |
| Reytingni ko'rish | ✅ | ✅ | ✅ |
| Arizani tasdiqlash yoki rad etish | | ✅ | ✅ |
| Zakaz yaratish va holatini o'zgartirish | | ✅ | ✅ |
| Ustaga coin berish, adashganini qaytarib olish (sabab yozish majburiy) | | tarixni ko'radi | ✅ |
| Qaytarishni (vozvrat) rasmiylashtirish | | so'rov yuboradi | ✅ |
| Sovg'a so'rovini tasdiqlash va topshirish | | ✅ | ✅ |
| Bosqich, sovg'a, promokod, ruletkani sozlash | | ko'radi | ✅ |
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
1. Bosh sahifa: coin, bosqich rangi, keyingi bosqichgacha qolgani va qachon tushishi mumkinligi
2. Tarix: coin kirim-chiqimi
3. Sovg'alar: yutilgan sovg'alar va coin do'koni
4. Ruletka
5. Promokod
6. Reyting
7. Profil: ma'lumotlar

**Adminka** (kompyuter uchun)
1. Bosh panel: kutilayotgan ishlar va oy ko'rsatkichlari
2. Invoice (arizalar)
3. Ustalar
4. Coin berish: ustani tanlash, miqdor, sabab va hamma berilganlar tarixi
5. So'rovlar: 3D konfiguratordan kelganlar
6. Zakazlar
7. Sovg'a so'rovlari
8. Sozlamalar: bosqichlar, sovg'alar, promokodlar, ruletka
9. Reyting
10. Xodimlar va audit (faqat Admin)

> "Invoice" so'zi interfeysda ustalar arizasi bo'limini bildiradi. Bazada bu jadval `application` deb ataladi, keyin haqiqiy to'lov invoice lari qo'shilsa adashmaslik uchun.

## 1.5. Texnik talablar

| Talab | Mezon |
|---|---|
| Pul aniqligi | Coin yo'qolmaydi va ikki marta yozilmaydi. Har bir o'zgarishning manbasi bor |
| Tezlik | Usta sahifalari o'rtacha 4G da 3 soniya ichida ochiladi |
| Qurilma | Eng kichik ekran 360 px, quyosh ostida o'qiladigan kontrast |
| Mavjudlik | Redis yoki xabar yuborish ishlamay qolsa ham zakaz va coin berish to'xtamaydi |
| Zaxira | Baza har kuni nusxalanadi, tiklash har oy sinab ko'riladi |
| Kuzatuv | Admin va operatorning har bir muhim amali audit jurnalida qoladi |
