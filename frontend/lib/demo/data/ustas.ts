import type { LevelKey, Usta } from "@/lib/domain/types";

export const ME_ID = "usta-jasur";

type Row = [
  name: string, region: string, level: LevelKey, monthBall: number, ball: number,
  balance: number, pending: number, previousRank: number, orders: number, experience: number,
];

/** Yanvar balli bo'yicha tartiblangan */
const ROWS: Row[] = [
  ["Bekzod Rahimov", "Toshkent shahri", "platina", 8400, 71200, 3180000, 1240000, 2, 14, 12],
  ["Anvar Saidov", "Samarqand", "oltin", 7900, 46800, 2140000, 870000, 1, 12, 9],
  ["Rustam Tursunov", "Buxoro", "oltin", 7100, 38400, 1960000, 540000, 3, 11, 8],
  ["Jasur Karimov", "Toshkent viloyati", "kumush", 6700, 17600, 1250000, 600000, 6, 4, 6],
  ["Diyor Bozorov", "Farg'ona", "kumush", 6200, 16900, 980000, 310000, 4, 9, 7],
  ["Timur Valiyev", "Toshkent shahri", "oltin", 5900, 29700, 1520000, 450000, 5, 10, 11],
  ["Jamshid Komilov", "Namangan", "kumush", 5600, 15300, 870000, 260000, 8, 8, 5],
  ["Azizbek Mirzayev", "Andijon", "kumush", 5200, 14100, 640000, 190000, 7, 8, 4],
  ["Sherzod Qodirov", "Qashqadaryo", "oltin", 4800, 24600, 1310000, 0, 9, 7, 10],
  ["Otabek Nazarov", "Xorazm", "kumush", 4300, 12800, 720000, 215000, 12, 7, 6],
  ["Ulug'bek Sobirov", "Jizzax", "kumush", 3900, 11200, 455000, 0, 10, 6, 5],
  ["Farhod Ergashev", "Navoiy", "kumush", 3600, 9800, 390000, 175000, 11, 5, 8],
  ["Sanjar Umarov", "Surxondaryo", "kumush", 3100, 8700, 512000, 0, 15, 5, 3],
  ["Doniyor Xolmatov", "Sirdaryo", "kumush", 2800, 7900, 268000, 90000, 13, 4, 6],
  ["Ilhom Yusupov", "Samarqand", "kumush", 2500, 6600, 344000, 0, 14, 4, 4],
  ["Murod Hakimov", "Toshkent viloyati", "bronza", 2100, 4700, 186000, 64000, 18, 3, 2],
  ["Shohruh Aliyev", "Buxoro", "bronza", 1800, 4100, 142000, 0, 16, 3, 3],
  ["Bobur Ismoilov", "Andijon", "bronza", 1400, 3300, 98000, 28000, 17, 2, 1],
  ["Laziz Toshpo'latov", "Qoraqalpog'iston", "bronza", 1100, 2600, 71000, 0, 20, 2, 5],
  ["Kamron Usmonov", "Farg'ona", "bronza", 800, 1900, 54000, 16000, 19, 1, 2],
  ["Nodir Sharipov", "Namangan", "bronza", 500, 1200, 30000, 0, 22, 1, 1],
  ["Asror Jo'rayev", "Xorazm", "bronza", 300, 900, 21000, 0, 21, 1, 2],
];

export const ustas: Usta[] = ROWS.map(
  ([name, region, level, monthBall, ball, balance, pending, previousRank, monthOrders, experience], index) => ({
    id: name === "Jasur Karimov" ? ME_ID : `usta-${index + 1}`,
    name,
    region,
    level,
    monthBall,
    ball,
    balance,
    pending,
    previousRank,
    monthOrders,
    experience,
    phone: name === "Jasur Karimov" ? "+998901234567" : `+99891${(2340000 + index * 11173).toString()}`,
    status: name === "Asror Jo'rayev" ? "blocked" : "active",
    registeredAt: new Date(Date.UTC(2026, index % 11, 3 + ((index * 5) % 24), 6, 15)).toISOString(),
  }),
);

/** Reytingi ko'rsatiladigan oylar, yangisi birinchi */
export const RANKING_MONTHS = [
  { id: "2027-01", month: 0, year: 2027 },
  { id: "2026-12", month: 11, year: 2026 },
  { id: "2026-11", month: 10, year: 2026 },
] as const;

export type RankingMonth = (typeof RANKING_MONTHS)[number]["id"];
export const CURRENT_MONTH: RankingMonth = RANKING_MONTHS[0].id;

/** O'tgan oylar uchun barqaror namuna: joriy natijadan bir xil formula bilan olinadi */
export function monthResultOf(usta: Usta, month: RankingMonth) {
  if (month === CURRENT_MONTH) return { ball: usta.monthBall, orders: usta.monthOrders };
  const shift = month === "2026-12" ? 7 : 11;
  const factor = 0.72 + (((usta.previousRank * shift) % 10) / 10) * 0.45;
  return { ball: Math.round((usta.monthBall * factor) / 100) * 100, orders: Math.max(1, Math.round(usta.monthOrders * factor)) };
}
