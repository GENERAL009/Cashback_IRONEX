/**
 * Ekranda ko'rsatish uchun hisob-kitoblar. Haqiqiy hisobni server bajaradi,
 * qoidalar bir xil: docs/02-biznes-qoidalar.md va backend/modules/loyalty/rules.py.
 */
import type { Level, LevelKey, Order, OrderStatus, ProductKey, RouletteConfig, RouletteSegment } from "./types";

export const MAX_RATE_BPS = 1000;
export const SOM_PER_BALL = 10_000;

export function coinsFor(amount: number, rateBps: number) {
  return Math.floor((amount * rateBps) / 10_000);
}

export function rateFor(level: Level, product?: ProductKey) {
  const rate = (product && level.productRates[product]) ?? level.rateBps;
  return Math.min(rate, MAX_RATE_BPS);
}

export function findLevel(levels: Level[], key: LevelKey) {
  const level = levels.find((item) => item.key === key);
  if (!level) throw new Error(`Bosqich topilmadi: ${key}`);
  return level;
}

export function levelProgress(levels: Level[], key: LevelKey, ball: number) {
  const current = findLevel(levels, key);
  const next = levels[levels.indexOf(current) + 1] ?? null;
  return {
    current,
    next,
    remaining: next ? Math.max(0, next.minBall - ball) : 0,
    percent: next ? Math.min(100, Math.floor((ball / next.minBall) * 100)) : 100,
  };
}

const ORDER_FLOW: Record<OrderStatus, OrderStatus[]> = {
  draft: ["confirmed", "cancelled"],
  confirmed: ["in_production", "cancelled"],
  in_production: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

export function nextOrderStatuses(status: OrderStatus) {
  return ORDER_FLOW[status];
}

export function orderCoins(order: Order) {
  return order.status === "cancelled" ? 0 : coinsFor(order.amount, order.rateBps);
}

export function totalProbability(config: RouletteConfig) {
  return config.segments.reduce((sum, segment) => sum + segment.probability, 0);
}

/** Ehtimol bo'yicha sektor tanlaydi. Qoldig'i tugagan sovrin qatnashmaydi. */
export function pickSegment(segments: RouletteSegment[]) {
  const available = segments.filter((segment) => segment.remaining !== 0);
  let point = Math.random() * available.reduce((sum, segment) => sum + segment.probability, 0);
  return available.find((segment) => (point -= segment.probability) < 0) ?? available[0];
}

/** 1 spinning o'rtacha narxi. "Yana spin" qayta aylantirish sifatida hisobga olinadi (docs 2.10). */
export function averageSpinCost(config: RouletteConfig) {
  const cost = config.segments.reduce(
    (sum, segment) => sum + (segment.prize === "spin" ? 0 : (segment.value * segment.probability) / 100),
    0,
  );
  const again = config.segments
    .filter((segment) => segment.prize === "spin")
    .reduce((sum, segment) => sum + segment.probability / 100, 0);
  return again < 1 ? Math.round(cost / (1 - again)) : 0;
}

/** Bosqichlar jadvalidagi birinchi xato yoki null */
export function validateLevels(levels: Level[]) {
  for (const [index, level] of levels.entries()) {
    if (index > 0 && level.minBall <= levels[index - 1].minBall) {
      return `${level.name}: kerakli ball ${levels[index - 1].name} dan katta bo'lsin`;
    }
    const rates = [level.rateBps, ...Object.values(level.productRates)];
    if (rates.some((rate) => rate !== null && (rate < 0 || rate > MAX_RATE_BPS || !Number.isFinite(rate)))) {
      return `${level.name}: foiz 0 dan ${MAX_RATE_BPS / 100}% gacha bo'lsin`;
    }
  }
  return null;
}
