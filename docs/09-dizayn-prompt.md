# 9. Dizayn uchun prompt

## Qanday ishlatiladi

1. GPT da yangi chat oching. IRONEX logotipi bo'lsa, birinchi xabarga biriktiring.
2. **A. Asosiy prompt** ni to'liq yuboring. U loyihani tushuntiradi va uslubni belgilaydi.
3. Keyin **B** dagi ekran promptlarini **bittadan** yuboring. Bitta rasmda bitta ekran bo'lsa, matnlar aniqroq chiqadi.
4. Natija yoqmasa, **C** dagi tuzatish iboralaridan foydalaning.

Promptlar ingliz tilida, chunki rasm generatorlari uni odatda aniqroq bajaradi. Ekrandagi yozuvlar o'zbekcha berilgan. Rasmdagi mayda matnda xato chiqishi mumkin, haqiqiy matn kodda yoziladi. Brend ranglari ma'lum bo'lmagani uchun ranglar taxminiy, logotip kelgach almashtiring.

---

## A. Asosiy prompt

```text
You are a senior product designer. I will describe a product, then ask you for one screen at a time as a high-fidelity UI image. Keep the same visual system across every image in this chat.

THE COMPANY
IRONEX is a manufacturer in Uzbekistan. It produces corrugated metal sheets (profnastil) for roofs, walls and fences, does metal cutting and metal bending, and makes metal shelving racks.

THE PRODUCT
"IRONEX Cashback" is a loyalty platform for ustalar: independent craftsmen who install corrugated sheets. When an usta brings a client to IRONEX, the usta earns a percentage of the client's order as coins (1 coin = 1 so'm).

HOW IT WORKS, STEP BY STEP
1. The usta fills in a short form and either confirms through a Telegram bot or just leaves a phone number.
2. The application lands in the "Invoice" section of the admin panel. An operator reads it and approves or rejects it.
3. An approved usta gets a personal account and one free roulette spin.
4. The usta registers clients. When a client's order is completed and paid, coins and points (ball) are credited. New coins stay pending for 7 days.
5. Points move the usta through four levels: Bronza 2%, Kumush 2,5%, Oltin 3%, Platina 4% cashback. Reaching a level unlocks a free gift.
6. Coins cannot be withdrawn as cash. They are exchanged for goods in a gift shop, for example a microwave oven or a power tool. The usta collects a gift at the office by showing a 6-digit code.
7. Promo codes give extra coins, a higher percentage or extra spins.
8. A monthly leaderboard ranks ustalar by points and creates competition.

THREE ROLES
- Usta: uses a phone, often outdoors on a building site, in bright sunlight, sometimes with dirty or gloved hands. Not a tech expert.
- Operator (Marketing): uses a desktop all day to process applications, orders and gifts.
- Admin: uses a desktop to configure percentages, levels, gifts, promo codes and the roulette, and to see results.

VISUAL DIRECTION
- Mood: a well-run metal workshop. Solid, precise, honest, proud of craft.
- Signature element: the trapezoidal wave of a corrugated metal sheet. Use it with restraint: as the progress bar shape, as the edge of the level card, and in the roulette wheel rim. Do not use it as wallpaper.
- Colour: light, cool galvanised-grey background (#EEF1F3), white surfaces, near-black steel text (#14191D). Primary colour is signal blue RAL 5005 (#005387). Coins use one warm yellow (#F2B705) and nothing else uses that yellow. Green only for success, red only for errors and rejection.
- Level colours look like coated metal sheets: bronze, silver, gold, platinum.
- Typography: a sturdy grotesque sans-serif with clear numerals. Coin balances are the largest text on the screen. Use tabular figures in tables.
- Shape: small corner radius (6 to 8 px), thin borders, very little shadow.
- Real photography of roofs, sheets and tools where a photo is needed. No stock-style smiling office people.

USABILITY RULES
- Mobile frame 390 x 844. One main action per screen, buttons at least 52 px high, strong contrast.
- Desktop frame 1440 x 900. Dense but readable tables, left sidebar navigation.
- All interface text is in Uzbek, Latin script. Use exactly the text I give you and do not invent extra text.
- Numbers use spaces: 1 250 000.

AVOID
Purple or neon gradients, glassmorphism, dark crypto-app look, casino look, floating 3D coins everywhere, emoji as icons, cartoon mascots, cards nested inside cards.

OUTPUT
A flat, front-facing UI screenshot. No device mockup, no hand holding a phone, no perspective, no annotations.

Reply only "Ready", then wait for my first screen request.
```

---

## B. Ekranlar

### B1. Uslub taxtasi (birinchi shuni oling)

```text
Create a style board for IRONEX Cashback in one 1600 x 1200 image: colour swatches, type scale, primary and secondary buttons, an input field, status badges with the texts "Yangi", "Kutilmoqda", "Tasdiqlandi", "Rad etildi", the corrugated-wave progress bar, four level badges "Bronza", "Kumush", "Oltin", "Platina", the coin icon, and a 12-icon set (home, clients, gift, wheel, trophy, profile, order, phone, telegram, promo code, settings, history).
```

### B2. Landing, telefon

```text
Mobile landing page, 390 px wide, tall scroll. Hero: a real photo of a craftsman fixing a blue corrugated sheet on a roof. Headline: "Mijoz olib keling, cashback oling". Subtext: "Har bir zakazdan 4% gacha". Button: "Usta bo'lib qo'shilish". Below, three steps drawn along one continuous corrugated line: "Ro'yxatdan o'ting", "Mijoz yozdiring", "Coin va sovg'a oling". Then the four levels with 2%, 2,5%, 3%, 4%.
```

### B3. Ariza formasi

```text
Mobile screen. Title: "Usta arizasi". Fields: "Ism", "Familiya", "Telefon raqam" with prefix +998, "Yoshingiz", "Necha yildan beri tom yopasiz?", "Ish faoliyatingiz qayerda?" (region select), "Qanday tomlar qilgansiz?" (chips), "Bajargan ishlaringizdan rasm yoki video", "Brigadangizda necha kishi bor?", "Bir oyda nechta obyekt ola olasiz?", "Qaysi tuman va viloyatlarda ishlay olasiz?", "1 m² ish haqingiz qancha?", "Qilgan ishingizga kafolat berasizmi, qancha muddatga?", "Oxirgi 2 ta buyurtmachingizning telefon raqami". Checkbox: "Ma'lumotlarimni qayta ishlashga roziman". Primary button with Telegram icon: "Telegram orqali tasdiqlash". Below it a clearly visible secondary button: "Telefon raqamimni qoldirish". Small helper text under the secondary button: "Operator sizga qo'ng'iroq qiladi".
```

### B4. Telegram bot suhbati

```text
Telegram chat screen on mobile with a bot named "IRONEX Cashback". Bot message: "Assalomu alaykum, Jasur! Arizangizni tasdiqlash uchun telefon raqamingizni yuboring." A large keyboard button at the bottom: "Raqamimni yuborish". Then the user's shared contact card. Then the bot reply: "Rahmat! Arizangiz operatorga yuborildi."
```

### B5. Usta bosh sahifasi (eng muhim ekran)

```text
Mobile home screen for an usta. Top: "Salom, Jasur" and a bell icon. Main block: very large balance "1 250 000" with the coin icon, below it "Kutilmoqda: 600 000". Level block in silver metal: "Kumush, 2,5%", a corrugated-wave progress bar 88% full, text "Oltingacha 2 400 ball". Main button: "Mijoz yozdirish". A row: "1 ta bepul spin" with a small wheel icon. A row: "Reytingda 4-o'rin". Bottom navigation: "Asosiy", "Mijozlar", "Sovg'alar", "Reyting", "Profil".
```

### B6. Mijozlarim

```text
Mobile list screen. Title: "Mijozlarim". Button: "Yangi mijoz". Four rows, each with a client name, product, and status badge: "Aziz, Profnastil, Zakaz berdi", "Nodira, Stellaj, Bog'lanildi", "Sardor, Metall gibka, Yangi", "Olim, Profnastil, Bajarildi". The last row also shows "+600 000" with the coin icon.
```

### B7. Ruletka

```text
Mobile screen with a prize wheel. It should look like a precise machined steel disc with a corrugated rim, not a casino. Six segments: "5 000", "10 000", "25 000", "Yana 1 spin", "100 000", "Asbob". Title: "Xush kelibsiz sovg'asi". Text: "1 ta bepul spin". Button: "Aylantirish". Small link: "Shartlar va ehtimollar". Then a second version of the same screen after winning: "Tabriklaymiz! 25 000 coin" and the button "Hamyonga o'tish".
```

### B8. Sovg'alar

```text
Mobile gifts screen with two tabs: "Bosqich sovg'alari" (active) and "Coin do'koni". A vertical path of four levels. Bronza is completed. Kumush is current and shows an unlocked gift "Ish kiyimi to'plami" with the button "Olish". Oltin is locked and shows "Shurupovert" and "2 400 ball qoldi". Platina is locked and shows "Katta sovg'a". Use realistic product photos.
```

### B8b. Coin do'koni

```text
Mobile gifts screen, second tab "Coin do'koni" active. Top line: "Balans: 1 250 000" with the coin icon. A two-column grid of goods with realistic product photos, name and coin price: "Mikroto'lqinli pech" 900 000, "Elektr choynak" 250 000, "Drel" 700 000, "Changyutgich" 1 600 000. Affordable goods have the button "Almashtirish". The last one is not affordable and shows "350 000 coin yetmayapti" instead of the button.
```

### B9. Sovg'ani olish kodi

```text
Mobile screen. Title: "Sovg'angiz tayyor". Photo of a folded work uniform. A large QR code and below it a very large code "482 916". Text: "Kodni operatorga ko'rsating". Address row: "IRONEX ofisi" and hours "09:00-18:00". Status line with four steps: "So'raldi", "Tasdiqlandi", "Tayyor", "Topshirildi", the third step active.
```

### B10. Reyting

```text
Mobile leaderboard. Title: "Yanvar reytingi", small text: "Oy oxirigacha 9 kun". The top three stand on a podium made of stacked metal sheets: "Bekzod R." 8 400, "Anvar S." 7 900, "Rustam T." 7 100. Below, a ranked list with name, region, level badge and points. The current user's row is highlighted and pinned: "4. Siz" 6 700. Text above it: "3-o'ringacha 400 ball".
```

### B11. Adminka: Invoice

```text
Desktop 1440 x 900 admin screen. Left sidebar: "Bosh panel", "Invoice", "Ustalar", "Mijozlar", "Zakazlar", "Cashback", "Sovg'alar", "Sozlamalar". Active: "Invoice" with a counter 12. Main area: a table of applications with columns "Usta", "Telefon", "Hudud", "Tasdiqlash", "Vaqt". The "Tasdiqlash" column uses three badges: green "Telegram", grey "Telefon", amber "Raqam mos emas". Right side panel with the selected application's details and two buttons: "Tasdiqlash" and "Rad etish".
```

### B12. Adminka: bosh panel

```text
Desktop admin dashboard. First row is work waiting for action, as clickable counts: "Yangi arizalar 12", "Cashback tasdig'i 3", "Sovg'a so'rovlari 5". Below: one line chart "Ustalar olib kelgan savdo" for 12 months, and a table "Oyning eng faol ustalari" with five rows: name, level, orders, sales. Calm and dense. No decorative widgets.
```

### B13. Adminka: foiz va bosqichlar

```text
Desktop admin settings screen. Title: "Foiz va bosqichlar". An editable table with four rows, Bronza, Kumush, Oltin, Platina, and columns "Kerakli ball" (0, 5 000, 20 000, 50 000), "Asosiy foiz" (2%, 2,5%, 3%, 4%), "Profnastil", "Rezka", "Gibka", "Stellaj", "Sovg'a". One cell is being edited. Right panel titled "Hisoblab ko'rish": order amount 24 000 000, level Kumush, result 600 000 coin. Buttons: "Saqlash", "Bekor qilish".
```

### B14. Adminka: ruletka sozlamasi

```text
Desktop admin screen. Title: "Ruletka". Left: a live preview of the steel wheel. Right: a table of six segments with columns "Sovrin", "Ehtimol", "Qoldiq": 45%, 28%, 15%, 8%, 3%, 1%. Footer row "Jami 100%" in green. Field: "Yangi ustaga spin soni" with value 1. Text: "1 spin o'rtacha narxi: 14 800 so'm". Toggle "Faol". Button "Saqlash".
```

### B15. Kelajak: 3D uy konfiguratori

```text
Desktop concept screen for a future phase. Centre: a realistic 3D model of a one-storey house with a corrugated metal roof and fence. Right panel: tabs "Tom", "Devor", "Panjara", a row of RAL colour swatches with RAL 5005 selected, a profile type selector, and an estimate "Taxminiy narx: 24 000 000 so'm". Button: "Zakaz qoldirish". Same visual system as the other screens.
```

---

## C. Tuzatish iboralari

| Muammo | Yuboriladigan matn |
|---|---|
| Uslub o'zgarib ketdi | `Match the style board from the first image exactly: same colours, type, radius and icons.` |
| Matn xato chiqdi | `Regenerate with the same layout. Fix this text exactly: "..."` |
| Juda bezakli | `Remove decoration. Keep only elements I listed. More white space, fewer borders.` |
| Kazinoga o'xshab qoldi | `Less casino. Make it look like a precise industrial tool made of steel.` |
| Telefon maketi qo'shib yubordi | `Flat front-facing screenshot only, no device frame, no perspective.` |
| Yana variant kerak | `Give me a different layout for the same screen with the same visual system.` |
