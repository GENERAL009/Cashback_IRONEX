/**
 * Ekranda oldindan ko'rsatish uchun hisob-kitoblar. Haqiqiy hisobni server bajaradi,
 * qoidalar bir xil: docs/02-biznes-qoidalar.md va backend/modules/loyalty/rules.py.
 */
import type { OrderStatus, PrizeType, UstaMe } from "@/lib/api/types";

export const SOM_PER_BALL = 10_000;
/** Ruletka ehtimollari shu yig'indiga teng bo'ladi: 100% */
export const FULL_WEIGHT = 10_000;

export function coinsFor(amount: number, rateBps: number) {
  return Math.floor((amount * rateBps) / 10_000);
}

/** Keyingi bosqich yo'lining necha foizi o'tilgan */
export function levelPercent({ ball, next_level }: Pick<UstaMe, "ball" | "next_level">) {
  return next_level ? Math.min(100, Math.floor((ball / next_level.min_ball) * 100)) : 100;
}

const ORDER_FLOW: Record<OrderStatus, OrderStatus[]> = {
  draft: ["confirmed", "cancelled"],
  confirmed: ["in_production", "cancelled"],
  in_production: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
  returned: [],
};

export const nextOrderStatuses = (status: OrderStatus) => ORDER_FLOW[status];

type Prize = { prize_type: PrizeType; value: number; weight: number };

/** Yutgan sektor raqami. Faqat adminkadagi sinov uchun: ustaning yutug'ini server tanlaydi. */
export function pickPrize(prizes: Prize[]) {
  let point = Math.random() * prizes.reduce((sum, { weight }) => sum + weight, 0);
  return Math.max(0, prizes.findIndex(({ weight }) => (point -= weight) < 0));
}

/** 1 spinning o'rtacha narxi, so'mda. "Yana spin" qayta aylantirish sifatida hisobga olinadi (docs 2.10). */
export function averageSpinCost(prizes: Prize[]) {
  const sum = (kind: (type: PrizeType) => boolean) =>
    prizes.reduce((total, { prize_type, value, weight }) => total + (kind(prize_type) ? value * weight : 0), 0);
  const again = sum((type) => type === "spin");
  return again < FULL_WEIGHT ? Math.round(sum((type) => type !== "spin") / (FULL_WEIGHT - again)) : 0;
}

export type LevelRates = { name: string; min_ball: number; rate_bps: number | null; category_rates: Record<string, number | null> };

/** Bosqichlar jadvalidagi birinchi xato yoki null */
export function validateLevels(levels: LevelRates[], maxRateBps: number) {
  for (const [index, level] of levels.entries()) {
    if (index > 0 && level.min_ball <= levels[index - 1].min_ball) {
      return `${level.name}: kerakli ball ${levels[index - 1].name} dan katta bo'lsin`;
    }
    if (level.rate_bps === null) return `${level.name}: asosiy foizni kiriting`;
    if ([level.rate_bps, ...Object.values(level.category_rates)].some((rate) => rate !== null && rate > maxRateBps)) {
      return `${level.name}: foiz ${maxRateBps / 100}% dan oshmasin`;
    }
  }
  return null;
}
