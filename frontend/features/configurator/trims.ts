import type { Point, Polygon } from "./calc/polygon";

/** Detal turadigan joy: uzunligi shunga qarab hisoblanadi */
export type TrimPlace = "eave" | "verge" | "ridge" | "valley" | "top" | "snow" | "cornice" | "sill" | "plinth";
export type TrimDecor = "teeth" | "brackets" | "beads";
/** Bir guruhdan hisobda bitta detal turadi: uyga ikki xil kon'yok qo'yilmaydi */
type TrimGroup = "eave" | "verge" | "ridge" | "valley" | "top" | "snow" | "cornice" | "sill" | "plinth";

export type Trim = {
  id: string;
  name: string;
  place: TrimPlace;
  group: TrimGroup;
  /** Kesimi. Karnizda: [devordan chiqishi 0…1, tomdan pastga 0…1]; qolganida rasm uchun nuqtalar. */
  section: Polygon;
  decor?: TrimDecor;
  /** Bitta detal uchun, so'm. Namuna narxlar. */
  price: number;
  /** Bitta detal uzunligi, metr */
  length: number;
  /** Ulanishda ustma-ust, sm */
  overlap: number;
  /** Balandligi, sm */
  height: number;
};

const RIGHT = Math.PI / 2;
function curve([ax, ay]: Point, [bx, by]: Point, shape: (t: number) => Point, steps = 14): Polygon {
  return Array.from({ length: steps + 1 }, (_, index) => {
    const [x, y] = shape(index / steps);
    return [ax + (bx - ax) * x, ay + (by - ay) * y];
  });
}
const bulge = (a: Point, b: Point) => curve(a, b, (t) => [1 - Math.cos(t * RIGHT), Math.sin(t * RIGHT)]);
const cove = (a: Point, b: Point) => curve(a, b, (t) => [Math.sin(t * RIGHT), 1 - Math.cos(t * RIGHT)]);
const wave = (a: Point, b: Point) => curve(a, b, (t) => [t - Math.sin(2 * Math.PI * t) / 6.6, t], 22);
/** Yarim dumaloq valik */
const roll = (x: number, top: number, bottom: number, radius: number): Polygon =>
  Array.from({ length: 15 }, (_, index) => {
    const angle = (Math.PI * index) / 14;
    return [x + radius * Math.sin(angle), top + ((bottom - top) * (1 - Math.cos(angle))) / 2];
  });

const ARC: Polygon = Array.from({ length: 13 }, (_, index) => {
  const angle = Math.PI * (1 - index / 12);
  return [50 + 38 * Math.cos(angle), 58 - 36 * Math.sin(angle)];
});

const strip = (id: string, place: TrimPlace, name: string, price: number, section: Polygon, more: Partial<Trim> = {}): Trim =>
  ({ id, place, group: place, name, section, price, length: 2, overlap: 10, height: 10, ...more });
const cornice = (id: string, name: string, price: number, section: Polygon, more: Partial<Trim> = {}): Trim =>
  ({ id, place: "cornice", group: "cornice", name, section, price, length: 2, overlap: 0, height: 25, ...more });

export const TRIMS: Trim[] = [
  strip("eave", "eave", "Karniz profili", 45_000, [[12, 30], [56, 30], [82, 66], [82, 76]]),
  strip("verge", "verge", "Shamol profili", 50_000, [[10, 48], [44, 30], [72, 30], [72, 76], [64, 70]]),
  strip("ridge", "ridge", "Kon'yok", 60_000, [[8, 68], [14, 64], [50, 30], [86, 64], [92, 68]]),
  strip("ridge-shaped", "ridge", "Shaklli kon'yok", 70_000, [[8, 68], [36, 40], [40, 28], [60, 28], [64, 40], [92, 68]]),
  strip("ridge-round", "ridge", "Yarim dumaloq kon'yok", 85_000, [[6, 64], ...ARC, [94, 64]]),
  strip("valley", "valley", "Ichki endova", 70_000, [[6, 34], [14, 32], [50, 66], [86, 32], [94, 34]], { overlap: 15 }),
  strip("valley-shaped", "valley", "Shaklli endova", 85_000, [[6, 30], [26, 62], [42, 62], [50, 48], [58, 62], [74, 62], [94, 30]], { overlap: 15 }),
  strip("joint", "top", "Shtrobasiz tutashuv", 55_000, [[20, 18], [20, 60], [30, 66], [88, 66]]),
  strip("joint-cut", "top", "Shtrobali tutashuv", 60_000, [[10, 18], [22, 18], [22, 62], [32, 66], [88, 66], [94, 72]]),
  strip("snow", "snow", "Qor to'sig'i", 75_000, [[6, 72], [28, 72], [50, 24], [66, 24], [66, 72], [50, 72], [50, 24], [72, 72], [94, 72]]),
  cornice("cornice-classic", "Klassik karniz", 120_000, [[1, 0], [1, 0.12], ...wave([0.96, 0.14], [0.64, 0.44]), [0.58, 0.45], [0.58, 0.55], ...bulge([0.56, 0.56], [0.24, 0.8]), ...roll(0.2, 0.82, 0.95, 0.09), [0.16, 0.95], [0.1, 1], [0, 1]]),
  cornice("cornice-round", "Yumaloq karniz", 110_000, [[1, 0], [1, 0.1], [0.94, 0.1], ...bulge([0.94, 0.14], [0.2, 0.86]), [0.14, 0.86], ...roll(0.12, 0.88, 1, 0.08), [0, 1]]),
  cornice("cornice-cove", "Botiq karniz", 115_000, [[1, 0], [1, 0.14], ...roll(0.92, 0.14, 0.3, 0.09), [0.86, 0.3], ...cove([0.84, 0.32], [0.18, 0.86]), ...roll(0.16, 0.86, 1, 0.08), [0, 1]]),
  cornice("cornice-wave", "To'lqinsimon karniz", 125_000, [[1, 0], [1, 0.1], ...wave([0.95, 0.12], [0.12, 0.9]), [0.12, 1], [0, 1]]),
  cornice("cornice-double", "Qo'sh valikli karniz", 135_000, [[1, 0], [1, 0.08], [0.78, 0.08], ...roll(0.78, 0.1, 0.46, 0.2), [0.58, 0.48], [0.58, 0.54], ...roll(0.46, 0.56, 0.92, 0.2), [0.2, 0.94], [0.2, 1], [0, 1]], { height: 28 }),
  cornice("cornice-teeth", "Tishli karniz", 160_000, [[1, 0], [1, 0.1], ...bulge([0.95, 0.12], [0.62, 0.38]), [0.55, 0.38], [0.55, 0.46], [0.3, 0.46], [0.3, 0.78], ...bulge([0.34, 0.78], [0.14, 0.94]), [0.1, 1], [0, 1]], { height: 28, decor: "teeth" }),
  cornice("cornice-brackets", "Kronshteynli karniz", 190_000, [[1, 0], [1, 0.12], ...wave([0.95, 0.14], [0.8, 0.3]), [0.22, 0.32], [0.22, 0.76], ...roll(0.18, 0.78, 0.94, 0.1), [0.12, 1], [0, 1]], { height: 32, decor: "brackets" }),
  cornice("cornice-beads", "Sharchali karniz", 175_000, [[1, 0], [1, 0.12], ...bulge([0.95, 0.14], [0.55, 0.48]), [0.45, 0.5], [0.3, 0.52], [0.3, 0.74], ...cove([0.28, 0.76], [0.1, 0.96]), [0.1, 1], [0, 1]], { height: 28, decor: "beads" }),
  strip("sill", "sill", "Deraza suv qaytargichi", 40_000, [[14, 30], [14, 42], [82, 62], [82, 74], [74, 72]], { overlap: 0, height: 5 }),
  strip("plinth", "plinth", "Sokol suv qaytargichi", 38_000, [[24, 20], [24, 44], [78, 62], [78, 76], [70, 72]], { overlap: 5, height: 7 }),
];

/** Hisobga qo'shilgan detal: narx va o'lchamlarini mijoz o'zgartirishi mumkin */
export type ChosenTrim = Pick<Trim, "id" | "price" | "length" | "overlap" | "height"> & {
  /** Umumiy uzunlik, metr. null: uy rejasidan hisoblanadi */
  metres: number | null;
  /** Karnizning devordan chiqishi, sm. null: tom karnizi bo'yicha */
  depth: number | null;
};

export const trimOf = (id: string) => TRIMS.find((trim) => trim.id === id)!;
/** Shu joyga tanlangan detal */
export const trimAt = (chosen: ChosenTrim[], place: TrimPlace) => chosen.find(({ id }) => trimOf(id).place === place);

/** Qo'shadi yoki olib tashlaydi. Shu guruhdagi oldingi detal o'rniga yangisi turadi. */
export function toggleTrim(chosen: ChosenTrim[], trim: Trim): ChosenTrim[] {
  const others = chosen.filter(({ id }) => trimOf(id).group !== trim.group);
  if (chosen.some(({ id }) => id === trim.id)) return others;
  const { id, price, length, overlap, height } = trim;
  return [...others, { id, price, length, overlap, height, metres: null, depth: null }];
}
