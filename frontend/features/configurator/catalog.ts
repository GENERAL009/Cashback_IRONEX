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

export type ProfileKey = "trapetsiya" | "tolqin" | "cherepitsa";

/** Narx 1 pogon metr uchun, so'm. Namuna qiymatlar: haqiqiysi kelgach, shu yerda almashtiriladi. */
export const PROFILES: Record<ProfileKey, { name: string; product: string; price: number; parts: PartKey[] }> = {
  trapetsiya: { name: "Trapetsiya", product: "Profnastil", price: 80_000, parts: ["roof", "walls", "fence"] },
  tolqin: { name: "To'lqin", product: "Profnastil", price: 80_000, parts: ["roof", "walls", "fence"] },
  cherepitsa: { name: "Metall cherepitsa", product: "Metall cherepitsa", price: 80_000, parts: ["roof"] },
};

export type ExtraKey = "gutter" | "pipe" | "screw";

/** Har tomga kerak bo'ladigan qo'shimcha mahsulotlar. Narxlar ham namuna. */
export const EXTRAS: Record<ExtraKey, { name: string; price: number }> = {
  gutter: { name: "Tarnov (3 m)", price: 110_000 },
  pipe: { name: "Quvur (3 m)", price: 100_000 },
  screw: { name: "Samorezlar", price: 500 },
};
