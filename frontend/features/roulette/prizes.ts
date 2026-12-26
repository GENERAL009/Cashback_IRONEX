import type { PrizeType } from "@/lib/api/types";
import { formatNumber } from "@/lib/format";

export type Prize = { prize_type: PrizeType; value: number; gift_name: string | null };

/** G'ildirak sektoridagi yozuv: "25 000", "Yana 1 spin" yoki sovg'a nomi */
export function prizeLabel({ prize_type, value, gift_name }: Prize) {
  if (prize_type === "gift") return gift_name ?? "Sovg'a";
  return prize_type === "spin" ? `Yana ${value} spin` : formatNumber(value);
}
