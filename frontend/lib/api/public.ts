import { api, unwrap } from "./client";
import type { PublicLevel } from "./types";

/** Backend javob bermasa ham bosh sahifa ochiladi: boshlang'ich qiymatlar (backend `seed`) */
const DEFAULT_LEVELS: PublicLevel[] = [
  { name: "Bronza", min_ball: 0, rate_bps: 200, position: 1, color: "" },
  { name: "Kumush", min_ball: 5_000, rate_bps: 250, position: 2, color: "" },
  { name: "Oltin", min_ball: 20_000, rate_bps: 300, position: 3, color: "" },
  { name: "Platina", min_ball: 50_000, rate_bps: 400, position: 4, color: "" },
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
