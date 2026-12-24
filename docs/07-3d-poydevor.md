# 7. 3D uylar uchun poydevor

MVP dan keyingi g'oya: mijoz yoki usta 3D uyni ko'radi, tomiga profnastil turi va rangini tanlaydi, hisob-kitobni oladi va zakaz qoldiradi.

## 7.1. Kelajakdagi oqim

```mermaid
flowchart LR
    A[3D uy tanlanadi] --> B[Tom, devor, panjara tanlanadi]
    B --> C[Profnastil turi va RAL rangi]
    C --> D[Maydon va taxminiy narx]
    D --> E[Konfiguratsiya saqlanadi]
    E --> F[Lead yaratiladi, usta biriktiriladi]
    F --> G[Oddiy zakaz va cashback oqimi]
```

Oxirgi ikki qadam MVP da tayyor bo'ladi. 3D faqat lead yaratishning yangi yo'li, cashback qismi o'zgarmaydi.

## 7.2. Hozir qilinadigan ishlar

| Poydevor | Nega hozir |
|---|---|
| Mahsulot katalogi SKU bilan: qalinlik, foydali eni (mm), profil balandligi (mm), RAL kodi | 3D material va maydon hisobi shu ma'lumotdan olinadi. Keyin yig'ish qimmat |
| Rang nom bilan emas, RAL kod bilan | "Ko'k" ni 3D da ko'rsatib bo'lmaydi, RAL 5005 ni bo'ladi |
| `media_asset` jadvali `kind` maydoni bilan | Rasm va 3D fayl bitta mexanizmda saqlanadi |
| S3 mos fayl ombori | 3D fayllar katta, ilova serverida turmasligi kerak |
| `lead.source` va `lead.context` (JSON) | 3D konfiguratsiya jadvalni o'zgartirmasdan ulanadi |
| Frontend React da | React Three Fiber to'g'ridan-to'g'ri qo'shiladi |

## 7.3. Hozir qilinmaydigan ishlar

3D kutubxona o'rnatilmaydi, uy modellari jadvali yaratilmaydi, admin panelda 3D bo'lim bo'lmaydi. Talab aniq bo'lmaguncha ular ortiqcha kod.

## 7.4. Keyin qo'shiladigan jadvallar (reja)

```mermaid
erDiagram
    HOUSE_MODEL ||--|{ HOUSE_SLOT : qismlari
    HOUSE_MODEL ||--|| MEDIA_ASSET : "3D fayl"
    HOUSE_SLOT }o--|| PRODUCT_CATEGORY : "mos mahsulot"
    HOUSE_MODEL ||--o{ CONFIGURATION : asosida
    CONFIGURATION ||--|{ CONFIGURATION_ITEM : tanlovlar
    CONFIGURATION_ITEM }o--|| PRODUCT_VARIANT : mahsulot
    CONFIGURATION ||--o| LEAD : aylanadi

    HOUSE_SLOT {
        uuid id PK
        string mesh_name "fayldagi qism nomi"
        string kind "roof, wall, fence"
        numeric area_m2
    }
    CONFIGURATION {
        uuid id PK
        uuid house_model_id FK
        int schema_version
        bigint estimated_price
    }
```

## 7.5. Texnik yo'nalish

- **Fayl:** glTF, `.glb` ko'rinishida. Geometriya Meshopt yoki Draco, teksturalar KTX2 bilan siqiladi.
- **Model talabi:** tom, devor va panjara alohida nomlangan qismlar bo'lishi kerak, o'lcham birligi metr. Bu 3D dizaynerga beriladigan asosiy shart.
- **Ko'rsatish:** React Three Fiber, faqat 3D sahifada yuklanadi. Usta kabineti og'irlashmaydi.
- **Hajm:** telefon uchun bitta uy 5 MB gacha (maqsad), oddiy va batafsil variantlari bilan.
- **Zaif telefon:** 3D o'rniga oldindan olingan rasmlar ko'rsatiladi.
- **Qayta ishlash:** yuklangan modelni siqish alohida Celery navbatida. Serverni band qilsa, alohida servisga chiqadi.
- **Narx:** 3D dagi summa taxminiy. Yakuniy narxni operator tasdiqlaydi, cashback faqat haqiqiy zakazdan.
