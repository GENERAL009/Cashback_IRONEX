import type { Option } from "@/components/ui/field";
import { MONTHS, tashkent } from "./format";

/** Reyting oyi: "2027-01". Oy chegarasi Toshkent vaqti bo'yicha. */
const periodOf = (year: number, month: number) => `${year}-${String(month + 1).padStart(2, "0")}`;

/** Joriy oydan orqaga qarab oylar */
export function recentPeriods(count = 12): Option[] {
  const now = tashkent(new Date().toISOString());
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - index, 1));
    const [year, month] = [date.getUTCFullYear(), date.getUTCMonth()];
    return { value: periodOf(year, month), label: `${MONTHS[month]} ${year}` };
  });
}

export const monthName = (period: string) => MONTHS[Number(period.slice(5, 7)) - 1];

/** Oy tugashiga qolgan to'liq kunlar */
export function daysLeftInMonth() {
  const now = tashkent(new Date().toISOString());
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate() - now.getUTCDate();
}
