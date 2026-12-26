import { api, unwrap } from "./client";
import type { PublicLevel } from "./types";

/** Backend javob bermasa ham bosh sahifa ochiladi: boshlang'ich qiymatlar (backend `seed`) */
const DEFAULT_LEVELS: PublicLevel[] = [
  { name: "Bronza", min_coins: 0, position: 1, color: "" },
  { name: "Kumush", min_coins: 1_000_000, position: 2, color: "" },
  { name: "Oltin", min_coins: 3_000_000, position: 3, color: "" },
  { name: "Platina", min_coins: 6_000_000, position: 4, color: "" },
];

/** Server komponentida chaqiriladi */
export async function getPublicLevels() {
  try {
    const levels = await unwrap(api.GET("/api/v1/public/levels"));
    return levels.length ? levels : DEFAULT_LEVELS;
  } catch {
    return DEFAULT_LEVELS;
  }
}
