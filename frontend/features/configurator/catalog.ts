import { SHEET, type SheetWidth } from "./calc/sheets";
import type { PartKey } from "./project";

/** Ekrandagi taxminiy ko'rinish. Aniq rang RAL katalogidan olinadi. */
export const COLORS = [
  { ral: "RAL 7024", name: "Grafit kulrang", hex: "#45494e" },
  { ral: "RAL 9005", name: "Qora", hex: "#131417" },
  { ral: "RAL 8017", name: "Shokolad", hex: "#442f29" },
  { ral: "RAL 3005", name: "Olcha qizil", hex: "#59191f" },
  { ral: "RAL 3009", name: "G'isht qizil", hex: "#6d342d" },
  { ral: "RAL 6005", name: "To'q yashil", hex: "#114232" },
  { ral: "RAL 5005", name: "Ko'k", hex: "#005387" },
  { ral: "RAL 9006", name: "Kumushrang", hex: "#a1a1a0" },
  { ral: "RAL 1014", name: "Fil suyagi", hex: "#dfcea1" },
  { ral: "RAL 9003", name: "Oq", hex: "#ecece7" },
] as const;

export type Ral = (typeof COLORS)[number]["ral"];
export const colorOf = (ral: Ral) => COLORS.find((color) => color.ral === ral)!;

export type ProfileKey = "ns17" | "ns22" | "ns35" | "n57" | "cherepitsa";

export type Profile = {
  name: string; product: string; price: number; parts: PartKey[];
  /** Shu gofra tanlanganda qo'yiladigan list eni, metr */
  sheet: SheetWidth;
  /** Gofra balandligi, mm */
  height: number;
  /** Listning ishchi enidagi to'lqinlar soni */
  waves: number;
};

const profnastil = (name: string, height: number, waves: number, sheet: SheetWidth, parts: PartKey[]): Profile =>
  ({ name, product: `Profnastil ${name}`, price: 80_000, parts, sheet, height, waves });

/**
 * Narx 1 pogon metr uchun, so'm. Namuna qiymatlar: haqiqiysi kelgach, shu yerda almashtiriladi.
 * Ishchi enlar IRONEX niki. HC-22, HC-35 va H-57 ning to'liq eni taxminiy: zavod o'lchami kelgach almashtiriladi.
 * Baland gofra (H-57) devor va panjaraga olinmaydi.
 */
export const PROFILES: Record<ProfileKey, Profile> = {
  ns17: profnastil("HC-17", 17, 8, SHEET, ["roof", "walls", "fence"]),
  ns22: profnastil("HC-22", 22, 7, { full: 1.03, working: 0.98 }, ["roof", "walls", "fence"]),
  ns35: profnastil("HC-35", 35, 5, { full: 1.06, working: 1 }, ["roof", "walls", "fence"]),
  n57: profnastil("H-57", 57, 5, { full: 0.96, working: 0.9 }, ["roof"]),
  cherepitsa: { name: "Metall cherepitsa", product: "Metall cherepitsa", price: 80_000, parts: ["roof"], sheet: SHEET, height: 25, waves: 5 },
};

export type ExtraKey = "gutter" | "pipe" | "screw";

/** Tarnov va detallar shu uzunlikdagi bo'laklar bilan sanaladi, metr */
export const PIECE = 1;
/** Quvurning standart uzunligi, metr */
export const PIPE_PIECE = 1.25;

/** Har tomga kerak bo'ladigan qo'shimcha mahsulotlar. Narxlar ham namuna, tarnov va quvurniki bitta bo'lak uchun. */
export const EXTRAS: Record<ExtraKey, { name: string; price: number }> = {
  gutter: { name: "Tarnov (1 m)", price: 37_000 },
  pipe: { name: "Quvur (1,25 m)", price: 41_000 },
  screw: { name: "Samorezlar", price: 500 },
};
