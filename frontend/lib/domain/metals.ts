import type { LevelKey } from "./types";

type Metal = { light: string; mid: string; dark: string; text: string };

/** Bosqich metallari: plastinka, medal va shohsupa bir xil rangdan foydalanadi */
export const METALS: Record<LevelKey, Metal> = {
  bronza: { light: "#d99a6c", mid: "#a9683c", dark: "#6b3b1d", text: "#1c0f07" },
  kumush: { light: "#dfe1e5", mid: "#a4a8af", dark: "#686c74", text: "#121316" },
  oltin: { light: "#f3d673", mid: "#d4af37", dark: "#8f6c17", text: "#17130a" },
  platina: { light: "#f4f6f8", mid: "#c3cad2", dark: "#7f8791", text: "#121316" },
};
