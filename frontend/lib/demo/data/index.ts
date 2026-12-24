import type {
  AppNotification, Application, AuditEntry, Gift, GiftClaim, Level, Promocode, RouletteConfig, StaffUser, Transaction,
  Verification,
} from "@/lib/domain/types";
import { approvals, clients, orders } from "./orders";
import { ME_ID, ustas } from "./ustas";

export { ME_ID } from "./ustas";

/** Namuna ma'lumotlardagi "bugun": 22-yanvar 2027. Reytingda oy oxirigacha 9 kun qoladi. */
export const DEMO_NOW = "2027-01-22T10:00:00.000Z";

const at = (day: number, hour: number, minute = 0, month = 0, year = 2027) =>
  new Date(Date.UTC(year, month, day, hour - 5, minute)).toISOString();

const noProductRates = { profnastil: null, rezka: null, gibka: null, stellaj: null };

const levels: Level[] = [
  { key: "bronza", name: "Bronza", minBall: 0, rateBps: 200, productRates: noProductRates, giftId: null },
  { key: "kumush", name: "Kumush", minBall: 5_000, rateBps: 250, productRates: noProductRates, giftId: "workwear" },
  { key: "oltin", name: "Oltin", minBall: 20_000, rateBps: 300, productRates: noProductRates, giftId: "screwdriver" },
  { key: "platina", name: "Platina", minBall: 50_000, rateBps: 400, productRates: noProductRates, giftId: "grand" },
];

const gifts: Gift[] = [
  { id: "microwave", name: "Mikroto'lqinli pech", image: "/images/gifts/microwave.webp", coinPrice: 900_000, stock: 6, active: true },
  { id: "kettle", name: "Elektr choynak", image: "/images/gifts/kettle.webp", coinPrice: 250_000, stock: 14, active: true },
  { id: "drill", name: "Drel", image: "/images/gifts/corded.webp", coinPrice: 700_000, stock: 9, active: true },
  { id: "vacuum", name: "Changyutgich", image: "/images/gifts/vacuum.webp", coinPrice: 1_600_000, stock: 3, active: true },
  { id: "workwear", name: "Ish kiyimi to'plami", image: "/images/gifts/workwear.webp", coinPrice: null, stock: 20, active: true },
  { id: "screwdriver", name: "Shurupovert", image: "/images/gifts/drill.webp", coinPrice: null, stock: 8, active: true },
  { id: "grand", name: "Katta sovg'a", image: "/images/gifts/vacuum.webp", coinPrice: null, stock: 2, active: true },
];

const claims: GiftClaim[] = [
  { id: "claim-1", ustaId: ME_ID, giftId: "kettle", source: "shop", coinSpent: 250_000, status: "ready", code: "482916", createdAt: at(18, 9, 30) },
  { id: "claim-2", ustaId: "usta-1", giftId: "microwave", source: "shop", coinSpent: 900_000, status: "requested", code: null, createdAt: at(21, 17, 10) },
  { id: "claim-3", ustaId: "usta-3", giftId: "drill", source: "shop", coinSpent: 700_000, status: "requested", code: null, createdAt: at(21, 14, 45) },
  { id: "claim-4", ustaId: "usta-5", giftId: "workwear", source: "level", coinSpent: 0, status: "requested", code: null, createdAt: at(21, 12, 0) },
  { id: "claim-5", ustaId: "usta-6", giftId: "screwdriver", source: "level", coinSpent: 0, status: "requested", code: null, createdAt: at(20, 16, 25) },
  { id: "claim-6", ustaId: "usta-7", giftId: "kettle", source: "shop", coinSpent: 250_000, status: "requested", code: null, createdAt: at(20, 10, 5) },
  { id: "claim-7", ustaId: "usta-2", giftId: "vacuum", source: "shop", coinSpent: 1_600_000, status: "delivered", code: "305771", createdAt: at(11, 11, 20) },
];

/** Yangisi birinchi. Yig'indisi balansga teng: 1 250 000 */
const transactions: Transaction[] = [
  { id: "tx-9", kind: "cashback", title: "Kamola, zakaz IR-1033", amount: 475_000, createdAt: at(19, 9, 0) },
  { id: "tx-8", kind: "gift_purchase", title: "Elektr choynak", amount: -250_000, createdAt: at(18, 9, 30) },
  { id: "tx-7", kind: "promo", title: "Promokod IRONEX50", amount: 50_000, createdAt: at(16, 13, 12) },
  { id: "tx-6", kind: "cashback", title: "Dilshod, zakaz IR-1026", amount: 525_000, createdAt: at(15, 9, 0) },
  { id: "tx-5", kind: "gift_purchase", title: "Drel", amount: -700_000, createdAt: at(14, 18, 5) },
  { id: "tx-4", kind: "cashback", title: "Jahongir, zakaz IR-1019", amount: 675_000, createdAt: at(13, 9, 0) },
  { id: "tx-3", kind: "cashback", title: "Zakaz IR-0987", amount: 300_000, createdAt: at(27, 9, 0, 11, 2026) },
  { id: "tx-2", kind: "cashback", title: "Zakaz IR-0962", amount: 165_000, createdAt: at(20, 9, 0, 11, 2026) },
  { id: "tx-1", kind: "roulette", title: "Ruletka yutug'i", amount: 10_000, createdAt: at(12, 19, 40, 11, 2026) },
];

const applicants: [string, string, string, string, number, Verification, string][] = [
  ["Jasur", "Temirov", "+998901234501", "Toshkent shahri", 3, "telegram", at(22, 14, 32)],
  ["Diyor", "Bakirov", "+998912345678", "Samarqand", 5, "phone", at(22, 13, 50)],
  ["Rustam", "To'rayev", "+998933456789", "Buxoro", 7, "mismatch", at(22, 13, 20)],
  ["Anvar", "Sultonov", "+998944567890", "Farg'ona", 2, "telegram", at(22, 12, 45)],
  ["Azizbek", "Mahmudov", "+998955678901", "Toshkent shahri", 4, "phone", at(22, 12, 30)],
  ["Eldor", "Rasulov", "+998977890123", "Andijon", 9, "telegram", at(22, 11, 10)],
  ["Siroj", "G'aniyev", "+998901122334", "Namangan", 1, "telegram", at(22, 10, 25)],
  ["Mansur", "Olimov", "+998933221100", "Qashqadaryo", 6, "phone", at(22, 9, 5)],
  ["Baxtiyor", "Zokirov", "+998909988776", "Xorazm", 11, "telegram", at(21, 18, 40)],
  ["Oybek", "Fayziyev", "+998945566778", "Navoiy", 3, "mismatch", at(21, 17, 15)],
  ["Hasan", "Abdullayev", "+998998877665", "Jizzax", 8, "phone", at(21, 16, 50)],
  ["Zohid", "Normatov", "+998917654321", "Surxondaryo", 2, "telegram", at(21, 15, 30)],
];

const applications: Application[] = applicants.map(
  ([firstName, lastName, phone, region, experience, verification, createdAt], index) => ({
    id: `application-${index + 1}`, firstName, lastName, phone, region, experience, verification, createdAt,
    status: "new",
    telegramPhone: verification === "mismatch" ? "+998971110022" : undefined,
  }),
);

const roulette: RouletteConfig = {
  newUstaSpins: 1,
  active: true,
  segments: [
    { id: "s1", label: "5 000", prize: "coin", value: 5_000, probability: 45, remaining: null },
    { id: "s2", label: "10 000", prize: "coin", value: 10_000, probability: 28, remaining: null },
    { id: "s3", label: "25 000", prize: "coin", value: 25_000, probability: 15, remaining: 400 },
    { id: "s4", label: "Yana 1 spin", prize: "spin", value: 0, probability: 8, remaining: null },
    { id: "s5", label: "100 000", prize: "coin", value: 100_000, probability: 3, remaining: 40 },
    { id: "s6", label: "Asbob", prize: "gift", value: 300_000, probability: 1, remaining: 5 },
  ],
};

const promocodes: Promocode[] = [
  { id: "promo-1", code: "IRONEX50", type: "coin", value: 50_000, expiresAt: at(31, 23, 59), maxTotal: 200, used: 137, active: true },
  { id: "promo-2", code: "BAHOR2027", type: "rate_boost", value: 100, expiresAt: at(31, 23, 59, 2), maxTotal: 100, used: 12, active: true },
  { id: "promo-3", code: "OMADLI1", type: "spin", value: 1, expiresAt: at(28, 23, 59, 1), maxTotal: 300, used: 208, active: true },
  { id: "promo-4", code: "YANGIYIL", type: "coin", value: 25_000, expiresAt: at(5, 23, 59), maxTotal: 150, used: 150, active: false },
];

const notifications: AppNotification[] = [
  { id: "n1", title: "Sovg'angiz tayyor", text: "Elektr choynakni IRONEX ofisidan olib ketishingiz mumkin.", createdAt: at(21, 15, 0), read: false },
  { id: "n2", title: "Cashback kutilmoqda", text: "Olimning zakazi bajarildi: 600 000 coin 7 kundan keyin ochiladi.", createdAt: at(20, 10, 0), read: false },
  { id: "n3", title: "3-o'ringacha 400 ball qoldi", text: "Oy oxirigacha 9 kun bor.", createdAt: at(19, 9, 0), read: true },
];

const staff: StaffUser[] = [
  { id: "staff-1", name: "Abdulla Karimov", phone: "+998900000001", role: "admin", status: "active" },
  { id: "staff-2", name: "Madina Yusupova", phone: "+998900000002", role: "operator", status: "active" },
  { id: "staff-3", name: "Sardor Aminov", phone: "+998900000003", role: "operator", status: "active" },
  { id: "staff-4", name: "Nigora Salimova", phone: "+998900000004", role: "operator", status: "blocked" },
];

const audit: AuditEntry[] = [
  { id: "audit-5", actor: "Madina Yusupova", action: "Sovg'a topshirildi", object: "Anvar Saidov, Changyutgich", createdAt: at(21, 15, 42) },
  { id: "audit-4", actor: "Abdulla Karimov", action: "Promokod yaratildi", object: "BAHOR2027", createdAt: at(20, 11, 8) },
  { id: "audit-3", actor: "Sardor Aminov", action: "Zakaz holati o'zgardi", object: "IR-1041, Bajarilgan", createdAt: at(19, 17, 25) },
  { id: "audit-2", actor: "Abdulla Karimov", action: "Usta bloklandi", object: "Asror Jo'rayev", createdAt: at(18, 10, 50) },
  { id: "audit-1", actor: "Abdulla Karimov", action: "Ruletka sozlandi", object: "Yangi ustalar g'ildiragi", createdAt: at(16, 9, 30) },
];

export const initialState = {
  levels,
  gifts,
  claims,
  transactions,
  applications,
  ustas,
  clients,
  orders,
  approvals,
  roulette,
  promocodes,
  notifications,
  staff,
  audit,
  /** Kirgan ustaning ruletka huquqi */
  spins: 1,
  spinsUsed: 0,
  /** Shu usta ishlatgan promokodlar */
  redeemedPromos: ["IRONEX50"],
  /** Ustaning xabar sozlamalari */
  notify: { cashback: true, ranking: true },
};

export type DemoState = typeof initialState;
