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

/** Oyning birinchi va oxirgi kuni, sana filtri uchun. Bo'sh qiymat: barcha oylar */
export function monthRange(period: string) {
  if (!period) return { date_from: "", date_to: "" };
  const [year, month] = period.split("-").map(Number);
  return { date_from: `${period}-01`, date_to: `${period}-${new Date(Date.UTC(year, month, 0)).getUTCDate()}` };
}

export const monthName = (period: string) => MONTHS[Number(period.slice(5, 7)) - 1];

/** Oy tugashiga qolgan to'liq kunlar */
export function daysLeftInMonth() {
  const now = tashkent(new Date().toISOString());
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate() - now.getUTCDate();
}
