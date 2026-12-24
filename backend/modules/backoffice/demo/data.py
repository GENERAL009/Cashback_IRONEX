"""Lokal ko'rish uchun namuna ma'lumot. Raqamlar mijoz tasdiqlagan ekran rasmlaridan olingan."""

from typing import NamedTuple

JASUR_PHONE = "+998901234567"
OPERATOR_PHONE = "+998900000002"


class UstaRow(NamedTuple):
    name: str
    region: str
    month_ball: int  # joriy oyda ochilgan ball
    today_ball: int  # shundan bugun ochilgani: reytingda "o'rin o'zgardi" belgisi uchun
    ball: int
    balance: int
    pending_amount: int  # cashbacki kutilayotgan zakaz summasi
    month_orders: int
    experience: int
    months_ago: int  # necha oy oldin ro'yxatdan o'tgan


JASUR = "Jasur Karimov"
USTAS = [
    UstaRow("Bekzod Rahimov", "Toshkent shahri", 8400, 700, 71200, 3_180_000, 0, 14, 12, 12),
    UstaRow("Anvar Saidov", "Samarqand", 7900, 0, 46800, 2_140_000, 8_000_000, 12, 9, 11),
    UstaRow("Rustam Tursunov", "Buxoro", 7100, 0, 38400, 1_960_000, 18_000_000, 11, 8, 10),
    UstaRow(JASUR, "Toshkent viloyati", 6700, 1900, 17600, 1_250_000, 24_000_000, 3, 6, 9),
    UstaRow("Diyor Bozorov", "Farg'ona", 6200, 0, 16900, 980_000, 12_400_000, 9, 7, 8),
    UstaRow("Timur Valiyev", "Toshkent shahri", 5900, 0, 29700, 1_520_000, 15_000_000, 10, 11, 7),
    UstaRow("Jamshid Komilov", "Namangan", 5600, 1000, 15300, 870_000, 10_400_000, 8, 5, 6),
    UstaRow("Azizbek Mirzayev", "Andijon", 5200, 500, 14100, 640_000, 7_600_000, 8, 4, 5),
    UstaRow("Sherzod Qodirov", "Qashqadaryo", 4800, 300, 24600, 1_310_000, 0, 7, 10, 4),
    UstaRow("Otabek Nazarov", "Xorazm", 4300, 800, 12800, 720_000, 8_600_000, 7, 6, 3),
    UstaRow("Ulug'bek Sobirov", "Jizzax", 3900, 0, 11200, 455_000, 0, 6, 5, 2),
    UstaRow("Farhod Ergashev", "Navoiy", 3600, 0, 9800, 390_000, 7_000_000, 5, 8, 12),
    UstaRow("Sanjar Umarov", "Surxondaryo", 3100, 700, 8700, 512_000, 0, 5, 3, 11),
    UstaRow("Doniyor Xolmatov", "Sirdaryo", 2800, 0, 7900, 268_000, 3_600_000, 4, 6, 10),
    UstaRow("Ilhom Yusupov", "Samarqand", 2500, 0, 6600, 344_000, 0, 4, 4, 9),
    UstaRow("Murod Hakimov", "Toshkent viloyati", 2100, 800, 4700, 186_000, 0, 3, 2, 8),
    UstaRow("Shohruh Aliyev", "Buxoro", 1800, 0, 4100, 142_000, 0, 3, 3, 7),
    UstaRow("Bobur Ismoilov", "Andijon", 1400, 0, 3300, 98_000, 1_400_000, 2, 1, 6),
    UstaRow("Laziz Toshpo'latov", "Qoraqalpog'iston", 1100, 400, 2600, 71_000, 0, 2, 5, 5),
    UstaRow("Kamron Usmonov", "Farg'ona", 800, 0, 1900, 54_000, 800_000, 1, 2, 4),
    UstaRow("Nodir Sharipov", "Namangan", 500, 300, 1200, 30_000, 0, 1, 1, 3),
    UstaRow("Asror Jo'rayev", "Xorazm", 300, 0, 900, 21_000, 0, 1, 2, 2),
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
# bosqich tartib raqami: sovg'a
LEVEL_GIFTS = {2: "workwear", 3: "screwdriver", 4: "grand"}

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
    ("BAHOR2027", "rate_boost", 100, 68, 100, 12, True),
    ("IRONEX50", "coin", 50_000, 9, 200, 137, True),
]

# telefon, ism, rol, bloklanganmi
STAFF = [
    ("+998900000001", "Abdulla Karimov", "admin", False),
    (OPERATOR_PHONE, "Madina Yusupova", "operator", False),
    ("+998900000003", "Sardor Aminov", "operator", False),
    ("+998900000004", "Nigora Salimova", "operator", True),
]

# ism, familiya, telefon, viloyat, tajriba, tasdiq, necha daqiqa oldin
APPLICATIONS = [
    ("Jasur", "Temirov", "+998901234501", "Toshkent shahri", 3, "telegram_ok", 28),
    ("Diyor", "Bakirov", "+998912345678", "Samarqand", 5, "none", 70),
    ("Rustam", "To'rayev", "+998933456789", "Buxoro", 7, "phone_mismatch", 100),
    ("Anvar", "Sultonov", "+998944567890", "Farg'ona", 2, "telegram_ok", 135),
    ("Azizbek", "Mahmudov", "+998955678901", "Toshkent shahri", 4, "none", 150),
    ("Eldor", "Rasulov", "+998977890123", "Andijon", 9, "telegram_ok", 230),
    ("Siroj", "G'aniyev", "+998901122334", "Namangan", 1, "telegram_ok", 275),
    ("Mansur", "Olimov", "+998933221100", "Qashqadaryo", 6, "none", 355),
    ("Baxtiyor", "Zokirov", "+998909988776", "Xorazm", 11, "telegram_ok", 1220),
    ("Oybek", "Fayziyev", "+998945566778", "Navoiy", 3, "phone_mismatch", 1305),
    ("Hasan", "Abdullayev", "+998998877665", "Jizzax", 8, "none", 1330),
    ("Zohid", "Normatov", "+998917654321", "Surxondaryo", 2, "telegram_ok", 1410),
]
MISMATCH_PHONE = "+998971110022"

# Oxirgi 11 to'liq oy savdosi, eskisi birinchi. Joriy oy ustalar zakazlaridan chiqadi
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

# Yakunlanmagan zakazlar: usta, mahsulot, summa, holat, to'langan ulush (%), necha kun oldin
OPEN_ORDERS = [
    ("Rustam Tursunov", "gibka", 14_500_000, "in_production", 50, 2),
    ("Diyor Bozorov", "stellaj", 21_000_000, "confirmed", 0, 2),
    ("Timur Valiyev", "profnastil", 33_250_000, "in_production", 100, 4),
    ("Jamshid Komilov", "rezka", 9_000_000, "draft", 0, 1),
    ("Azizbek Mirzayev", "profnastil", 17_750_000, "in_production", 40, 5),
    ("Sherzod Qodirov", "gibka", 26_000_000, "confirmed", 0, 3),
    ("Otabek Nazarov", "profnastil", 12_500_000, "cancelled", 0, 6),
    ("Farhod Ergashev", "stellaj", 8_000_000, "draft", 0, 0),
]
