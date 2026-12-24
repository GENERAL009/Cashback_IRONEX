export type PartKey = "roof" | "walls" | "fence";
export type ProfileKey = "trapetsiya" | "tolqin" | "cherepitsa";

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

/** Narx 1 m² uchun, so'm. Namuna qiymatlar: haqiqiysi keyin katalogdan keladi. */
export const PROFILES: Record<ProfileKey, { name: string; price: number; parts: PartKey[] }> = {
  trapetsiya: { name: "Trapetsiya", price: 150_000, parts: ["roof", "walls", "fence"] },
  tolqin: { name: "To'lqin", price: 155_000, parts: ["roof", "walls", "fence"] },
  cherepitsa: { name: "Metall cherepitsa", price: 175_000, parts: ["roof"] },
};

export const PARTS: Record<PartKey, string> = { roof: "Tom", walls: "Devor", fence: "Panjara" };

export type PartConfig = { ral: Ral; profile: ProfileKey; area: number | null; included: boolean };
export type HouseConfig = Record<PartKey, PartConfig>;

export const DEFAULT_CONFIG: HouseConfig = {
  roof: { ral: "RAL 7024", profile: "trapetsiya", area: 160, included: true },
  walls: { ral: "RAL 1014", profile: "trapetsiya", area: 135, included: false },
  fence: { ral: "RAL 7024", profile: "trapetsiya", area: 60, included: false },
};

export const colorOf = (ral: Ral) => COLORS.find((color) => color.ral === ral)!;

export function partPrice({ profile, area }: PartConfig) {
  return (area ?? 0) * PROFILES[profile].price;
}

export function estimate(config: HouseConfig) {
  return Object.values(config).reduce((sum, part) => sum + (part.included ? partPrice(part) : 0), 0);
}
