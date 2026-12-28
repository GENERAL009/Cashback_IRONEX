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

export type ProfileKey = "s8" | "s10" | "mp20" | "s21" | "ns35" | "ns44" | "n57" | "n60" | "n75" | "cherepitsa";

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
 * MP-20 va cherepitsa eni IRONEX niki, qolgan gofralarniki odatdagi zavod o'lchamlari (GOST 24045 qatori).
 * Past gofra (C-8, C-10) tomga qo'yilmaydi, balandi (HC-44 dan) devor va panjaraga olinmaydi.
 */
export const PROFILES: Record<ProfileKey, Profile> = {
  s8: profnastil("C-8", 8, 10, { full: 1.2, working: 1.15 }, ["walls", "fence"]),
  s10: profnastil("C-10", 10, 11, { full: 1.15, working: 1.1 }, ["walls", "fence"]),
  mp20: profnastil("MP-20", 20, 8, SHEET, ["roof", "walls", "fence"]),
  s21: profnastil("C-21", 21, 10, { full: 1.051, working: 1 }, ["roof", "walls", "fence"]),
  ns35: profnastil("HC-35", 35, 5, { full: 1.06, working: 1 }, ["roof", "walls", "fence"]),
  ns44: profnastil("HC-44", 44, 5, { full: 1.047, working: 1 }, ["roof"]),
  n57: profnastil("H-57", 57, 4, { full: 0.801, working: 0.75 }, ["roof"]),
  n60: profnastil("H-60", 60, 4, { full: 0.902, working: 0.845 }, ["roof"]),
  n75: profnastil("H-75", 75, 4, { full: 0.8, working: 0.75 }, ["roof"]),
  cherepitsa: { name: "Metall cherepitsa", product: "Metall cherepitsa", price: 80_000, parts: ["roof"], sheet: SHEET, height: 25, waves: 5 },
};

export type ExtraKey = "gutter" | "pipe" | "screw";

/** Har tomga kerak bo'ladigan qo'shimcha mahsulotlar. Narxlar ham namuna. */
export const EXTRAS: Record<ExtraKey, { name: string; price: number }> = {
  gutter: { name: "Tarnov (3 m)", price: 110_000 },
  pipe: { name: "Quvur (3 m)", price: 100_000 },
  screw: { name: "Samorezlar", price: 500 },
};
