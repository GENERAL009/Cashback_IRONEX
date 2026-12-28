"""Lokal ko'rish uchun namuna ma'lumot. Raqamlar mijoz tasdiqlagan ekran rasmlaridan olingan."""

from typing import NamedTuple

JASUR_PHONE = "+998901234567"
OPERATOR_PHONE = "+998900000002"
USTA_PASSWORD = "ironex-usta"  # hamma namuna usta va ariza uchun bitta


class UstaRow(NamedTuple):
    name: str
    region: str
    month_coins: int  # joriy oyda berilgan coin
    today_coins: int  # shundan bugun berilgani: reytingda "o'rin o'zgardi" belgisi uchun
    coins: int  # hamma vaqtda
    balance: int
    experience: int
    months_ago: int  # necha oy oldin ro'yxatdan o'tgan


JASUR = "Jasur Karimov"
USTAS = [
    UstaRow("Bekzod Rahimov", "Toshkent shahri", 2_100_000, 175_000, 17_800_000, 3_180_000, 12, 12),
    UstaRow("Anvar Saidov", "Samarqand", 1_975_000, 0, 11_700_000, 2_140_000, 9, 11),
    UstaRow("Rustam Tursunov", "Buxoro", 1_775_000, 0, 9_600_000, 1_960_000, 8, 10),
    UstaRow(JASUR, "Toshkent viloyati", 1_675_000, 475_000, 3_990_000, 1_250_000, 6, 9),
    UstaRow("Diyor Bozorov", "Farg'ona", 1_550_000, 0, 4_225_000, 980_000, 7, 8),
    UstaRow("Timur Valiyev", "Toshkent shahri", 1_475_000, 0, 7_425_000, 1_520_000, 11, 7),
    UstaRow("Jamshid Komilov", "Namangan", 1_400_000, 250_000, 3_825_000, 870_000, 5, 6),
    UstaRow("Azizbek Mirzayev", "Andijon", 1_300_000, 125_000, 3_525_000, 640_000, 4, 5),
    UstaRow("Sherzod Qodirov", "Qashqadaryo", 1_200_000, 75_000, 6_150_000, 1_310_000, 10, 4),
    UstaRow("Otabek Nazarov", "Xorazm", 1_075_000, 200_000, 3_200_000, 720_000, 6, 3),
    UstaRow("Ulug'bek Sobirov", "Jizzax", 975_000, 0, 2_800_000, 455_000, 5, 2),
    UstaRow("Farhod Ergashev", "Navoiy", 900_000, 0, 2_450_000, 390_000, 8, 12),
    UstaRow("Sanjar Umarov", "Surxondaryo", 775_000, 175_000, 2_175_000, 512_000, 3, 11),
    UstaRow("Doniyor Xolmatov", "Sirdaryo", 700_000, 0, 1_975_000, 268_000, 6, 10),
    UstaRow("Ilhom Yusupov", "Samarqand", 625_000, 0, 1_650_000, 344_000, 4, 9),
    UstaRow("Murod Hakimov", "Toshkent viloyati", 525_000, 200_000, 1_175_000, 186_000, 2, 8),
    UstaRow("Shohruh Aliyev", "Buxoro", 450_000, 0, 1_025_000, 142_000, 3, 7),
    UstaRow("Bobur Ismoilov", "Andijon", 350_000, 0, 825_000, 98_000, 1, 6),
    UstaRow("Laziz Toshpo'latov", "Qoraqalpog'iston", 275_000, 100_000, 650_000, 71_000, 5, 5),
    UstaRow("Kamron Usmonov", "Farg'ona", 200_000, 0, 475_000, 54_000, 2, 4),
    UstaRow("Nodir Sharipov", "Namangan", 125_000, 75_000, 300_000, 30_000, 1, 3),
    UstaRow("Asror Jo'rayev", "Xorazm", 75_000, 0, 225_000, 21_000, 2, 2),
]
BLOCKED = "Asror Jo'rayev"

# kalit, nomi, rasm, coin narxi (bo'sh: do'konda yo'q), ombordagi soni
GIFTS = [
    ("grand", "Katta sovg'a", "vacuum", None, 2),
    ("screwdriver", "Shurupovert", "drill", None, 8),
    ("workwear", "Ish kiyimi to'plami", "workwear", None, 20),
    ("vacuum", "Changyutgich", "vacuum", 1_600_000, 3),
    ("drill", "Drel", "corded", 700_000, 9),
    ("kettle", "Elektr choynak", "kettle", 250_000, 14),
    ("microwave", "Mikroto'lqinli pech", "microwave", 900_000, 6),
]
# sovrin turi, qiymati, ehtimol (bazis punkt), qolgan soni, sovg'a
WHEEL = [
    ("coin", 5_000, 4500, None, None),
    ("coin", 10_000, 2800, None, None),
    ("coin", 25_000, 1500, 400, None),
    ("spin", 1, 800, None, None),
    ("coin", 100_000, 300, 40, None),
    ("gift", 300_000, 100, 5, "screwdriver"),
]

# kod, turi, qiymati, necha kundan keyin tugaydi, jami soni, ishlatilgani, faolmi
PROMOCODES = [
    ("YANGIYIL", "coin", 25_000, -17, 150, 150, False),
    ("OMADLI1", "spin", 1, 37, 300, 208, True),
    ("BAHOR2027", "coin", 30_000, 68, 100, 12, True),
    ("IRONEX50", "coin", 50_000, 9, 200, 137, True),
]

# telefon, ism, rol, bloklanganmi
STAFF = [
    ("+998900000001", "Abdulla Karimov", "admin", False),
    (OPERATOR_PHONE, "Madina Yusupova", "operator", False),
    ("+998900000003", "Sardor Aminov", "operator", False),
    ("+998900000004", "Nigora Salimova", "operator", True),
]

# ism, familiya, telefon, yosh, tajriba, qilgan tomlari, brigada, oyiga obyekt, kafolat,
# raqami tasdiqlangan, necha daqiqa oldin
APPLICATIONS = [
    ("Jasur", "Temirov", "+998901234501", 29, 3, "Profnastil", 3, 2, "Ha", True, 28),
    ("Diyor", "Bakirov", "+998912345678", 34, 5, "Profnastil, Ondulin", 4, 3, "Ha", False, 70),
    ("Rustam", "To'rayev", "+998933456789", 41, 7, "Profnastil, Shifer", 6, 4, "Ha", False, 100),
    ("Anvar", "Sultonov", "+998944567890", 24, 2, "Shifer", 2, 1, "Yo'q", True, 135),
    ("Azizbek", "Mahmudov", "+998955678901", 31, 4, "Metallocherepitsa", 4, 2, "Ha", False, 150),
    ("Eldor", "Rasulov", "+998977890123", 45, 9, "Metallocherepitsa", 8, 5, "Ha", True, 230),
    ("Siroj", "G'aniyev", "+998901122334", 22, 1, "Profnastil", 2, 1, "Yo'q", True, 275),
    ("Mansur", "Olimov", "+998933221100", 38, 6, "Shifer, Profnastil", 5, 3, "Ha", False, 355),
    ("Baxtiyor", "Zokirov", "+998909988776", 49, 11, "Metallocherepitsa", 7, 4, "Ha", True, 1220),
    ("Oybek", "Fayziyev", "+998945566778", 27, 3, "Profnastil", 3, 2, "Yo'q", False, 1305),
    ("Hasan", "Abdullayev", "+998998877665", 43, 8, "Shifer, Profnastil", 5, 3, "Ha", False, 1330),
    ("Zohid", "Normatov", "+998917654321", 26, 2, "Profnastil", 3, 1, "Yo'q", True, 1410),
]

# mahsulot turi: coin berish sababi
GRANT_REASONS = {
    "profnastil": "Profnastil savdosi uchun",
    "gibka": "Gibka buyurtmalari uchun",
    "stellaj": "Stellaj savdosi uchun",
    "rezka": "Rezka buyurtmalari uchun",
}

# Oxirgi 11 to'liq oy savdosi, eskisi birinchi
MONTHLY_SALES = [
    348_000_000,
    455_000_000,
    521_000_000,
    684_000_000,
    612_000_000,
    548_000_000,
    627_000_000,
    589_000_000,
    742_000_000,
    668_000_000,
    705_000_000,
]

CURRENT_MONTH_SALES = 486_000_000

CATEGORIES = ["profnastil", "profnastil", "gibka", "stellaj", "rezka"]
CLIENT_NAMES = [
    "Sobir",
    "Lola",
    "Hamid",
    "Feruza",
    "Botir",
    "Nargiza",
    "Akmal",
    "Dilnoza",
    "Ergash",
    "Zulfiya",
    "Ismoil",
    "Barno",
    "Qodir",
    "Saida",
    "Tohir",
    "Mavluda",
]

# Yakunlanmagan zakazlar: mijoz, mahsulot, summa, holat, to'langan ulush (%), necha kun oldin
OPEN_ORDERS = [
    ("Aziz", "profnastil", 32_000_000, "in_production", 40, 1),
    ("Hamid", "gibka", 14_500_000, "in_production", 50, 2),
    ("Lola", "stellaj", 21_000_000, "confirmed", 0, 2),
    ("Botir", "profnastil", 33_250_000, "in_production", 100, 4),
    ("Nargiza", "rezka", 9_000_000, "draft", 0, 1),
    ("Akmal", "profnastil", 17_750_000, "in_production", 40, 5),
    ("Ergash", "gibka", 26_000_000, "confirmed", 0, 3),
    ("Zulfiya", "profnastil", 12_500_000, "cancelled", 0, 6),
    ("Barno", "stellaj", 8_000_000, "draft", 0, 0),
]

# 3D konfigurator so'rovlari: ism, telefon, izoh, holati, necha soat oldin.
# Izohni konfigurator shu ko'rinishda yozadi
LEADS = [
    (
        "Aziz",
        "+998935556677",
        "Uy 15 × 10 m, tom oddiy, 2 qiyalikli, 30°, 180 m². Tom: C21, RAL 8017, 30 ta list. "
        "Taxminan 32 000 000 so'm.",
        "ordered",
        52,
    ),
    (
        "Nodira",
        "+998901112244",
        "Uy 24 × 16 m, tom oddiy, 2 qiyalikli, 15°, 420 m². Tom: HC35, RAL 7024, 48 ta list. "
        "Taxminan 71 400 000 so'm.",
        "contacted",
        74,
    ),
    (
        "Malika",
        "+998912223344",
        "Uy 8 × 6 m, tom oddiy, 1 qiyalikli, 12°, 60 m². Tom: C8, RAL 3005, 8 ta list. "
        "Taxminan 8 100 000 so'm.",
        "lost",
        500,
    ),
    (
        "Gulnora",
        "+998905511200",
        "Uy 12 × 9 m, tom mansard, 4 qiyalikli, 35°, 140 m². Tom: C21, RAL 6005, 36 ta list. "
        "Taxminan 25 900 000 so'm.",
        "new",
        30,
    ),
    (
        "Zafar",
        "+998905529942",
        "Uy 30 × 18 m, tom oddiy, 2 qiyalikli, 10°, 560 m². Tom: HC35, RAL 9003, 60 ta list. "
        "Taxminan 95 200 000 so'm.",
        "new",
        21,
    ),
    (
        "Sardor",
        "+998977778899",
        "Uy 10 × 7 m, tom oddiy, 2 qiyalikli, 25°, 85 m². Tom: C8, RAL 8017, 20 ta list. "
        "Taxminan 11 900 000 so'm.",
        "new",
        9,
    ),
    (
        "Ravshan",
        "+998905548684",
        "Uy 6 × 4 m, tom oddiy, 1 qiyalikli, 8°, 26 m². Tom: C8, RAL 7024, 6 ta list. "
        "Taxminan 3 700 000 so'm.",
        "new",
        5,
    ),
]
