import { monthResultOf, type RankingMonth } from "@/lib/demo/data/ustas";
import type { Usta } from "@/lib/domain/types";

export type RankedUsta = { usta: Usta; rank: number; ball: number; orders: number; change: number };

/** Bloklangan va ball yig'magan ustalar reytingda ko'rinmaydi */
export function rankUstas(ustas: Usta[], month: RankingMonth): RankedUsta[] {
  return ustas
    .filter((usta) => usta.status === "active")
    .map((usta) => ({ usta, ...monthResultOf(usta, month) }))
    .filter(({ ball }) => ball > 0)
    .sort((a, b) => b.ball - a.ball)
    .map((item, index) => ({ ...item, rank: index + 1, change: item.usta.previousRank - (index + 1) }));
}
