# 5. Ma'lumotlar modeli

## 5.1. Umumiy qoidalar

- Pul va coin: butun son (`bigint`), so'mda. `float` ishlatilmaydi.
- Foiz: bazis punktda butun son. 2,5% = `250`, 100% = `10000`.
- Vaqt: UTC da saqlanadi, Toshkent vaqtida ko'rsatiladi. Oy chegarasi Toshkent vaqti bilan.
- Telefon: `+998XXXXXXXXX`.
- Kalit: UUIDv7, chunki tartibli va tashqaridan taxmin qilish qiyin.
- Moliyaviy yozuv o'chirilmaydi va tahrirlanmaydi. Xato teskari yozuv bilan tuzatiladi.
- Har jadvalda `created_at` bor, o'zgaradiganlarida `updated_at` ham.

## 5.2. Foydalanuvchi va arizalar

```mermaid
erDiagram
    USER ||--o| USTA : "usta profili"
    APPLICATION |o--o| USTA : yaratadi
    USER ||--o{ APPLICATION : "ko'rib chiqadi"
    LEVEL ||--o{ USTA : "joriy bosqich"

    USER {
        uuid id PK
        string phone UK
        string role "usta, operator, admin"
        string status "active, blocked"
        string password "xesh, faqat xodimda"
        string totp_secret "faqat xodim, shifrlangan"
    }
    USTA {
        uuid id PK
        uuid user_id FK
        string first_name
        string last_name
        string region
        string district
        int experience_years
        string specialties
        string referral_code UK "eski yozuvlarda"
        uuid level_id FK
        date level_dropped_at "bosqich oxirgi tushgan kun"
    }
    APPLICATION {
        uuid id PK
        string first_name
        string last_name
        string phone
        string region
        string district
        int experience_years
        string specialties
        int age
        int team_size
        int monthly_objects
        string work_areas
        int price_per_m2 "so'm"
        string warranty
        string reference_phones "2 tagacha"
        bool phone_confirmed "egasi kod bilan kirgan yoki operator gaplashgan"
        string status
        uuid assigned_to FK
        datetime claimed_at
        int contact_attempts
        string reject_reason
        datetime consent_at
    }
```

`APPLICATION.status`: `new`, `in_review`, `approved`, `rejected`.

Arizadagi ish rasmlari va videolari `media_asset` da turadi, arizaga `application_media` orqali bog'lanadi (5 tagacha).

## 5.3. So'rov va zakaz

```mermaid
erDiagram
    CLIENT ||--o{ LEAD : "haqida"
    LEAD ||--o{ SALES_ORDER : "zakazga aylanadi"
    CLIENT ||--o{ SALES_ORDER : beradi
    SALES_ORDER ||--|{ ORDER_ITEM : tarkibi
    PRODUCT_CATEGORY ||--o{ ORDER_ITEM : turi
    PRODUCT_VARIANT |o--o{ ORDER_ITEM : aniq
    SALES_ORDER ||--o{ ORDER_PAYMENT : tolovlar
    SALES_ORDER ||--o{ ORDER_RETURN : qaytarish

    CLIENT {
        uuid id PK
        string phone UK
        string full_name
    }
    LEAD {
        uuid id PK
        uuid client_id FK
        uuid category_id FK "nima kerak, bo'sh bo'lishi mumkin"
        string source "configurator_3d"
        string note
        jsonb context "3D konfiguratsiya, 4 KB gacha"
        string status "new, contacted, ordered, completed, lost"
    }
    SALES_ORDER {
        uuid id PK
        string number UK
        string document_ref "shartnoma yoki chek raqami"
        uuid client_id FK
        uuid lead_id FK
        uuid usta_id FK "coin oladigan usta, bo'sh bo'lishi mumkin"
        string status
        bigint coin_amount "ustaga berilgani, bo'sh: hali yo'q"
        bigint total_amount "yetkazish bilan"
        bigint service_amount "yetkazish va o'rnatish"
        bigint paid_amount
        bigint returned_amount
        datetime completed_at
        uuid created_by FK
    }
    ORDER_ITEM {
        uuid id PK
        uuid order_id FK
        uuid category_id FK
        uuid variant_id FK
        string title
        numeric quantity
        string unit "m2, dona, metr"
        bigint amount
        int coin_bps "coin berilgan paytdagi foiz"
    }
    ORDER_PAYMENT {
        uuid id PK
        uuid order_id FK
        bigint amount
        string method
        datetime paid_at
    }
    ORDER_RETURN {
        uuid id PK
        uuid order_id FK
        jsonb items "qator va summa"
        bigint amount
        string status "requested, approved, rejected"
        string reason
    }
```

`SALES_ORDER.status`: `draft`, `confirmed`, `in_production`, `completed`, `cancelled`, `returned`.

Eski yozuvlar saqlanadi: `client_attribution` jadvali, `lead.usta_id`, `order_item.cashback_eligible` ustunlari va `usta_form`, `referral` manbalari 2026-12-26 gacha bo'lgan davrdan qolgan. Yangi yozuvlarda ular ishlatilmaydi.

## 5.4. Coin, hamyon va bosqich

```mermaid
erDiagram
    USTA ||--o{ COIN_GRANT : oladi
    USER ||--o{ COIN_GRANT : "admin beradi"
    USTA ||--|| WALLET : ega
    WALLET ||--o{ COIN_ENTRY : yozuvlar
    COIN_GRANT ||--o| COIN_ENTRY : "coin yozuvi"

    COIN_GRANT {
        uuid id PK
        uuid usta_id FK
        bigint amount "coin, manfiy: tuzatish"
        string reason
        uuid created_by FK
    }
    WALLET {
        uuid usta_id PK
        bigint balance
    }
    COIN_ENTRY {
        uuid id PK
        uuid usta_id FK
        bigint amount "musbat yoki manfiy"
        string kind
        string ref_type
        uuid ref_id
        string idempotency_key UK
        bigint balance_after
        string comment
        uuid created_by FK
    }
    LEVEL {
        uuid id PK
        string name
        int position UK
        bigint min_coins "davrda olingan coin"
        string color
        bool is_active
    }
```

- `COIN_ENTRY.kind`: `grant`, `adjustment` (admin tuzatishi), `promo`, `roulette`, `gift_purchase`, `gift_refund`, `leaderboard`. Eski yozuvlarda `cashback` va `cashback_reversal` ham bor.
- `COIN_GRANT` va `COIN_ENTRY` jurnal: baza ularni o'zgartirish va o'chirishga ruxsat bermaydi.
- `ball_entry` va `cashback_rate` jadvallari, `coin_grant.ball`, `usta.personal_rate_bps` ball va foiz davridan qolgan: tarix uchun turadi, yangi yozuv qo'shilmaydi.
- `cashback_accrual` va `accrual_line` zakazdan avtomatik cashback davridan qolgan. Ular faqat tarix uchun turadi, yangi qator qo'shilmaydi.

## 5.5. Sovg'a, promokod, ruletka

```mermaid
erDiagram
    GIFT ||--o{ GIFT_CLAIM : sorov
    USTA ||--o{ GIFT_CLAIM : oladi
    PROMOCODE ||--o{ PROMO_REDEMPTION : ishlatilgan
    USTA ||--o{ PROMO_REDEMPTION : kiritgan
    ROULETTE_CAMPAIGN ||--|{ ROULETTE_SEGMENT : sektorlar
    USTA ||--o{ SPIN_GRANT : huquq
    SPIN_GRANT ||--o| SPIN_RESULT : natija
    ROULETTE_SEGMENT ||--o{ SPIN_RESULT : tushgan
    GIFT |o--o{ ROULETTE_SEGMENT : sovrin

    GIFT {
        uuid id PK
        string name
        uuid image_id FK
        bigint coin_price "bo'sh: do'konda sotilmaydi"
        int stock
        int reserved
        bool is_active
    }
    GIFT_CLAIM {
        uuid id PK
        uuid usta_id FK
        uuid gift_id FK
        string source "shop, roulette, eski yozuvlarda level"
        uuid source_id
        string status
        bigint coin_spent
        uuid substitute_id FK "tugagan sovg'a o'rniga"
        bool is_reserved "ombordan band qilingan"
        string pickup_code "shifrlangan"
        uuid handled_by FK
        datetime delivered_at
    }
    PROMOCODE {
        uuid id PK
        string code UK
        string type "coin, spin"
        int value
        datetime valid_from
        datetime valid_to
        int max_total
        int max_per_usta
        int used_count
        string audience "all, new"
        bool is_active
    }
    PROMO_REDEMPTION {
        uuid id PK
        uuid promocode_id FK
        uuid usta_id FK
        int sequence "shu ustaning nechanchi ishlatishi"
    }
    ROULETTE_CAMPAIGN {
        uuid id PK
        string name
        int version
        int new_usta_spins
        int spin_ttl_days
        bool is_active
    }
    ROULETTE_SEGMENT {
        uuid id PK
        uuid campaign_id FK
        string prize_type "coin, spin, gift"
        bigint value
        uuid gift_id FK
        int weight "bazis punkt, jami 10000"
        int remaining "bo'sh: cheksiz"
        int position
    }
    SPIN_GRANT {
        uuid id PK
        uuid usta_id FK
        string reason "new_usta, promo, roulette"
        datetime expires_at
        datetime used_at
    }
    SPIN_RESULT {
        uuid id PK
        uuid grant_id UK
        uuid segment_id FK
        string idempotency_key UK
    }
```

`GIFT_CLAIM.status`: `unlocked`, `requested`, `approved`, `ready`, `delivered`, `rejected`, `cancelled`.

## 5.6. Katalog, reyting va xizmat jadvallari

| Jadval | Asosiy maydonlar | Vazifasi |
|---|---|---|
| `product_category` | code, name, cashback_bps | Profnastil, rezka, gibka, stellaj |
| `product`, `product_variant` | sku, qalinlik, eni, RAL rang, narx | Katalog, [3D uchun ham asos](07-3d-poydevor.md) |
| `media_asset` | kind, url, status, meta | Rasm, keyin 3D model |
| `leaderboard_snapshot` | period, usta_id, rank, coins | Yopilgan oy natijasi |
| `outbox_event` | type, payload, status, attempts, next_attempt_at | Xabarga aylanishi kerak bo'lgan voqealar |
| `notification` | user_id, template, title, text, read_at | Kabinetdagi qo'ng'iroqcha. Topshirish kodi bu yerga yozilmaydi |
| `login_code` | phone, code_hash, expires_at, attempts, ip, sms_id, telegram_at, closed_at | Usta kirishi uchun kod. Raqam ro'yxatda bo'lmasa ham yaratiladi, shuning uchun foydalanuvchiga bog'lanmagan. Limitlar shu jadvaldan sanaladi |
| `sms_message` | phone, body, status, error, expires_at | OTP Sender navbati. `body` telefonga berilgach bo'shatiladi |
| `setting` | key, value, version | Bosqich davri va tushish oralig'i, muddatlar, ofis manzili, reyting sovrinlari, ruletka va promokod yoqilganmi, SMS matni va kunlik soni. Bot o'z nomini ham shu yerga yozadi |
| `idempotency_record` | user_id, scope, key, payload_hash, response | Takroriy so'rovga o'sha javob, 30 kun saqlanadi |
| `audit_log` | actor_id, action, object, object_label, before, after, ip | Kim nimani o'zgartirdi |

## 5.7. Bazadagi majburiy cheklovlar

Quyidagilar kodda emas, bazaning o'zida kafolatlanadi:

| Cheklov | Nimadan saqlaydi |
|---|---|
| `application`: faol holatda bitta `phone` | Takroriy ariza |
| `coin_grant`: 0 coinli yozuv bo'lmaydi | Bo'sh yozuv |
| `coin_grant`, `coin_entry`: UPDATE va DELETE taqiqlangan | Tarixni o'zgartirish |
| `coin_entry.idempotency_key` takrorlanmaydi, masalan `grant:<id>` | Coin ikki marta yozilishi |
| `gift_claim (usta_id, gift_id, source_id)` faqat `source = level` uchun takrorlanmaydi | Eski bosqich sovg'asi ikki marta |
| `promo_redemption (promocode_id, usta_id, sequence)` takrorlanmaydi | Limitdan ortiq ishlatish |
| `spin_result.grant_id` takrorlanmaydi | Bitta huquq bilan ikki spin |
| `gift`: `0 <= reserved <= stock` | Yo'q sovg'ani berish |
| `promocode.used_count <= max_total` | Umumiy limitdan oshish |

Bepul sovg'a rad etilsa yoki bekor qilinsa, yangi qator yaratilmaydi: o'sha qator `unlocked` holatiga qaytadi.

## 5.8. Coin yozish tartibi

Hamyonni o'zgartiradigan har bir amal shu tartibda ishlaydi:

```
1. Tranzaksiya boshlanadi
2. wallet qatori qulflanadi (SELECT ... FOR UPDATE)
3. Chiqim bo'lsa, balans yetishi tekshiriladi
4. coin_entry qo'shiladi (takroriy kalit bo'lsa, eski natija qaytadi)
5. wallet.balance yangilanadi
6. outbox_event qo'shiladi
7. Tranzaksiya yopiladi
```

Ikki amal bir-birini kutib qolmasligi uchun qulflar doim bir tartibda olinadi: `wallet`, keyin `gift` yoki `promocode`, keyin `roulette_segment`.
