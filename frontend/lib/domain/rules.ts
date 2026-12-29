/**
 * Ekranda oldindan ko'rsatish uchun hisob-kitoblar. Haqiqiy hisobni server bajaradi,
 * qoidalar bir xil: docs/02-biznes-qoidalar.md va backend/modules/loyalty/rules.py.
 */
import type { Application, OrderStatus, PrizeType, UstaMe } from "@/lib/api/types";

/** Ruletka ehtimollari shu yig'indiga teng bo'ladi: 100% */
export const FULL_WEIGHT = 10_000;

/** Foizlar bazis punktda: 250 = 2,5% */
export const FULL_RATE = 10_000;

/** Savdo summasidan ustaga necha coin (1 coin = 1 so'm). Kasr tashlab yuboriladi. */
export const coinsFromSale = (amount: number, rateBps: number) => Math.floor((amount * rateBps) / FULL_RATE);

/** Keyingi bosqich yo'lining necha foizi o'tilgan: faqat davr ichida olingan coin hisobga kiradi */
export function levelPercent({ window_coins, next_level }: Pick<UstaMe, "window_coins" | "next_level">) {
  return next_level ? Math.max(0, Math.min(100, Math.floor((window_coins / next_level.min_coins) * 100))) : 100;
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

/** Ariza bo'yicha hali qaror qilinmagan */
export const isOpenApplication = ({ status }: Pick<Application, "status">) => status === "new" || status === "in_review";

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

/** Bosqich chegaralaridagi birinchi xato yoki null */
export function validateLevels(levels: { name: string; min_coins: number }[]) {
  const index = levels.findIndex(({ min_coins }, position) => position > 0 && min_coins <= levels[position - 1].min_coins);
  return index < 0 ? null : `${levels[index].name}: kerakli coin ${levels[index - 1].name} dan katta bo'lsin`;
}
