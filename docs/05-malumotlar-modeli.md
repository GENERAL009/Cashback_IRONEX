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
    USER ||--o| TELEGRAM_ACCOUNT : ulangan
    APPLICATION ||--o{ TELEGRAM_TOKEN : token
    APPLICATION |o--o| USTA : yaratadi
    USER ||--o{ APPLICATION : "ko'rib chiqadi"
    LEVEL ||--o{ USTA : "joriy bosqich"

    USER {
        uuid id PK
        string phone UK
        string role "usta, operator, admin"
        string status "active, blocked"
        string password_hash "faqat xodim"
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
        string referral_code UK
        uuid level_id FK
        int level_min_ball "bosqich olingan paytdagi chegara"
        int personal_rate_bps "bo'sh bo'lishi mumkin"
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
        string channel "telegram, phone"
        string verification "none, telegram_ok, phone_mismatch"
        bigint telegram_id "tasdiqlangan bo'lsa"
        string telegram_phone
        string status
        uuid assigned_to FK
        datetime claimed_at
        int contact_attempts
        string reject_reason
        datetime consent_at
    }
    TELEGRAM_TOKEN {
        string token_hash PK
        uuid application_id FK
        datetime expires_at
        datetime used_at
    }
    TELEGRAM_ACCOUNT {
        bigint telegram_id PK
        uuid user_id FK
        string username
        bool bot_blocked
    }
```

`APPLICATION.status`: `awaiting_telegram`, `new`, `in_review`, `approved`, `rejected`.

Arizadagi ish rasmlari va videolari `media_asset` da turadi, arizaga `application_media` orqali bog'lanadi (5 tagacha).

## 5.3. Mijoz va zakaz

```mermaid
erDiagram
    USTA |o--o{ LEAD : yozdiradi
    CLIENT ||--o{ LEAD : "haqida"
    CLIENT ||--o{ CLIENT_ATTRIBUTION : biriktirilgan
    USTA ||--o{ CLIENT_ATTRIBUTION : egasi
    LEAD ||--o{ SALES_ORDER : "zakazga aylanadi"
    CLIENT ||--o{ SALES_ORDER : beradi
    USTA |o--o{ SALES_ORDER : "olib kelgan"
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
    CLIENT_ATTRIBUTION {
        uuid id PK
        uuid client_id FK
        uuid usta_id FK
        datetime starts_at
        datetime ends_at
    }
    LEAD {
        uuid id PK
        uuid usta_id FK "saytdan kelganida bo'sh"
        uuid client_id FK
        uuid category_id FK "nima kerak, bo'sh bo'lishi mumkin"
        string source "usta_form, referral, configurator_3d"
        string note
        jsonb context "3D konfiguratsiya, 4 KB gacha"
        string status "new, contacted, ordered, completed, lost"
    }
    SALES_ORDER {
        uuid id PK
        string number UK
        string document_ref "shartnoma yoki chek raqami"
        uuid client_id FK
        uuid usta_id FK
        uuid lead_id FK
        string status
        bigint eligible_amount "mahsulotlar"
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
        bool cashback_eligible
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

## 5.4. Cashback, hamyon va bosqich

```mermaid
erDiagram
    SALES_ORDER ||--o| CASHBACK_ACCRUAL : beradi
    CASHBACK_ACCRUAL ||--|{ ACCRUAL_LINE : qatorlar
    USTA ||--o{ CASHBACK_ACCRUAL : oladi
    USTA ||--|| WALLET : ega
    WALLET ||--o{ COIN_ENTRY : yozuvlar
    USTA ||--o{ BALL_ENTRY : ballar
    LEVEL ||--o{ CASHBACK_RATE : foizlar
    PRODUCT_CATEGORY |o--o{ CASHBACK_RATE : "tur bo'yicha"

    CASHBACK_ACCRUAL {
        uuid id PK
        uuid order_id UK
        uuid usta_id FK
        uuid level_id FK "o'sha paytdagi bosqich"
        bigint coin_amount
        int ball_amount
        string status
        datetime release_at
        string approval_reasons "limit, daily_limit, same_phone"
        uuid approved_by FK
    }
    ACCRUAL_LINE {
        uuid id PK
        uuid accrual_id FK
        uuid order_item_id FK
        bigint base_amount
        int rate_bps "nusxa"
        string rate_source "personal, category, level"
        int promo_bps
        bigint coin_amount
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
    BALL_ENTRY {
        uuid id PK
        uuid usta_id FK
        int amount
        uuid accrual_id FK
        string idempotency_key UK
        datetime effective_at
    }
    LEVEL {
        uuid id PK
        string name
        int position UK
        int min_ball
        string color
        bool is_active
    }
    CASHBACK_RATE {
        uuid id PK
        uuid level_id FK
        uuid category_id FK "bo'sh: bosqichning asosiy foizi"
        int rate_bps
        datetime valid_from
        datetime valid_to
    }
```

- `CASHBACK_ACCRUAL.status`: `needs_approval`, `pending`, `available`, `cancelled`, `reversed`.
- `COIN_ENTRY.kind`: `cashback`, `cashback_reversal`, `promo`, `roulette`, `gift_purchase`, `gift_refund`, `leaderboard`, `adjustment`.
- Kutilayotgan coin hamyonga yozilmaydi. U `pending` holatdagi cashbacklar yig'indisi sifatida ko'rsatiladi.

## 5.5. Sovg'a, promokod, ruletka

```mermaid
erDiagram
    LEVEL ||--o{ LEVEL_GIFT : beradi
    GIFT ||--o{ LEVEL_GIFT : tarkibi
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
    LEVEL_GIFT {
        uuid level_id FK
        uuid gift_id FK
    }
    GIFT_CLAIM {
        uuid id PK
        uuid usta_id FK
        uuid gift_id FK
        string source "level, shop, roulette"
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
        string type "coin, rate_boost, spin"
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
        uuid applied_accrual_id FK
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
| `product_category` | code, name | Profnastil, rezka, gibka, stellaj |
| `product`, `product_variant` | sku, qalinlik, eni, RAL rang, narx | Katalog, [3D uchun ham asos](07-3d-poydevor.md) |
| `media_asset` | kind, url, status, meta | Rasm, keyin 3D model |
| `leaderboard_snapshot` | period, usta_id, rank, ball | Yopilgan oy natijasi |
| `outbox_event` | type, payload, status, attempts, next_attempt_at | Yuborilishi kerak bo'lgan xabarlar |
| `notification` | user_id, channel, template, title, text, read_at, status | Xabarlar tarixi va kabinetdagi qo'ng'iroqcha. Kirish va topshirish kodi bu yerga yozilmaydi |
| `setting` | key, value, version | Umumiy maksimum, kutish kuni, biriktirish muddati, limitlar |
| `idempotency_record` | user_id, scope, key, payload_hash, response | Takroriy so'rovga o'sha javob, 30 kun saqlanadi |
| `audit_log` | actor_id, action, object, object_label, before, after, ip | Kim nimani o'zgartirdi |

## 5.7. Bazadagi majburiy cheklovlar

Quyidagilar kodda emas, bazaning o'zida kafolatlanadi:

| Cheklov | Nimadan saqlaydi |
|---|---|
| `application`: faol holatda bitta `phone` | Takroriy ariza |
| `client_attribution`: bir mijoz uchun muddatlar kesishmaydi (exclusion constraint) | Ikki usta bitta mijozni olishi |
| `cashback_accrual.order_id` takrorlanmaydi | Bir zakazga ikki marta cashback |
| `coin_entry.idempotency_key` takrorlanmaydi, masalan `accrual:<id>:release` | Coin ikki marta yozilishi |
| `gift_claim (usta_id, gift_id, source_id)` faqat `source = level` uchun takrorlanmaydi | Bosqich sovg'asi ikki marta |
| `promo_redemption (promocode_id, usta_id, sequence)` takrorlanmaydi | Limitdan ortiq ishlatish |
| `spin_result.grant_id` takrorlanmaydi | Bitta huquq bilan ikki spin |
| `gift`: `0 <= reserved <= stock` | Yo'q sovg'ani berish |
| `promocode.used_count <= max_total` | Umumiy limitdan oshish |

Bosqich yoki ruletka sovg'asi rad etilsa yoki bekor qilinsa, yangi qator yaratilmaydi: o'sha qator `unlocked` holatiga qaytadi.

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
