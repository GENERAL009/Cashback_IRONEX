import { formatDecimal } from "@/lib/format";
import type { Point, Polygon } from "./calc/polygon";
import { colorOf, PIECE, type Ral } from "./catalog";

/** Detal turadigan joy, `break`: mansard tepasi, tik qism tugagan chiziq. Uzunligi shunga qarab hisoblanadi */
export type TrimPlace = "gutter" | "eave" | "verge" | "ridge" | "valley" | "top" | "snow" | "cornice" | "break";
/** Bir guruhdan hisobda bitta detal turadi: uyga ikki xil kon'yok qo'yilmaydi */
type TrimGroup = TrimPlace;

export type Trim = {
  id: string;
  name: string;
  place: TrimPlace;
  group: TrimGroup;
  /** Kesimi. Karnizda: [devordan chiqishi 0…1, tomdan pastga 0…1]; qolganida rasm uchun nuqtalar. */
  section: Polygon;
  /** Bitta detal uzunligi, metr */
  length: number;
  /** Ulanishda ustma-ust, sm */
  overlap: number;
  /** Balandligi, sm */
  height: number;
  /** Devordan chiqishi, sm. Berilmasa, tom karnizi bo'yicha. */
  depth?: number;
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

const strip = (id: string, place: TrimPlace, name: string, section: Polygon, more: Partial<Trim> = {}): Trim =>
  ({ id, place, group: place, name, section, length: PIECE, overlap: 10, height: 10, ...more });
const cornice = (id: string, name: string, section: Polygon, more: Partial<Trim> = {}): Trim =>
  ({ id, place: "cornice", group: "cornice", name, section, length: PIECE, overlap: 0, height: 25, ...more });

/** Suratdan o'lchangan nuqta: [band yuzidan devor tomonga, tepadan pastga] */
type Traced = [inward: number, down: number];
/** Ikki nuqta orasidagi yoy. `sag`: o'rtasi devor tomonga (musbat) yoki tashqariga (manfiy) shuncha egiladi. */
const arc = ([ax, ay]: Traced, [bx, by]: Traced, sag: number, steps = 16): Traced[] => {
  const length = Math.hypot(bx - ax, by - ay);
  return Array.from({ length: steps + 1 }, (_, index) => {
    const t = index / steps;
    const bend = 4 * t * (1 - t) * sag;
    return [ax + (bx - ax) * t + ((by - ay) / length) * bend, ay + (by - ay) * t - ((bx - ax) / length) * bend];
  });
};
/** IRONEX karnizlari zavod suratlaridan ko'chirilgan. `shelf`: ustki tokcha eni, uning devordan oshgani devor ustida yotadi. */
function traced(shelf: number, points: Traced[]): Polygon {
  const deepest = Math.max(...points.map(([inward]) => inward));
  const lowest = Math.max(...points.map(([, down]) => down));
  return [[shelf, 0] as Traced, [0, 0] as Traced, ...points].map(([inward, down]) => [1 - inward / deepest, down / lowest]);
}

/**
 * "Luks tarnov" kesimi, metr: [karnizdan tashqariga, yuqoriga]. Zavod suratidan ko'chirilgan: orqasi tekis, tagi oldinga
 * yumaloq ko'tariladi, keyin pog'ona, botiq yoy va tik labi. O'lchamlar taxminiy, haqiqiysi kelgach shu yerda almashtiriladi.
 */
export const LUX_GUTTER: Polygon = [
  [0, 519], [0, 0], [277, 10], [434, 7], [513, 21], [585, 60], [626, 132], [650, 210], [656, 292], [639, 405], [727, 406],
  [726, 468], [736, 523], [761, 582], [803, 619], [839, 638], [908, 659], [908, 835], [840, 886],
].map(([out, up]) => [0.016 + out * 0.000176, -0.14 + up * 0.000176]);

const BASE_TRIMS: Trim[] = [
  // Oldi chapda: rasmda oldingi yuzasi ko'rinadi
  strip("gutter-lux", "gutter", "Luks tarnov", LUX_GUTTER.map(([out, up]): Point => [78 - out * 360, 24 - up * 360]).reverse(), { overlap: 0, height: 16 }),
  strip("eave", "eave", "Karniz profili", [[12, 30], [56, 30], [82, 66], [82, 76]]),
  strip("verge", "verge", "Shamol profili", [[10, 48], [44, 30], [72, 30], [72, 76], [64, 70]]),
  strip("ridge", "ridge", "Kon'yok", [[8, 68], [14, 64], [50, 30], [86, 64], [92, 68]]),
  strip("ridge-shaped", "ridge", "Shaklli kon'yok", [[8, 68], [36, 40], [40, 28], [60, 28], [64, 40], [92, 68]]),
  strip("ridge-round", "ridge", "Yarim dumaloq kon'yok", [[6, 64], ...ARC, [94, 64]]),
  strip("valley", "valley", "Ichki endova", [[6, 34], [14, 32], [50, 66], [86, 32], [94, 34]], { overlap: 15 }),
  strip("valley-shaped", "valley", "Shaklli endova", [[6, 30], [26, 62], [42, 62], [50, 48], [58, 62], [74, 62], [94, 30]], { overlap: 15 }),
  strip("joint", "top", "Shtrobasiz tutashuv", [[20, 18], [20, 60], [30, 66], [88, 66]]),
  strip("joint-cut", "top", "Shtrobali tutashuv", [[10, 18], [22, 18], [22, 62], [32, 66], [88, 66], [94, 72]]),
  strip("snow", "snow", "Qor to'sig'i", [[12, 74], [24, 72], [50, 20], [76, 72], [88, 74]]),
  cornice("cornice-classic", "Klassik karniz", [[0, 0], [1, 0], [1, 0.12], ...wave([0.96, 0.14], [0.64, 0.44]), [0.58, 0.45], [0.58, 0.55], ...bulge([0.56, 0.56], [0.24, 0.8]), ...roll(0.2, 0.82, 0.95, 0.09), [0.16, 0.95], [0.1, 1], [0, 1]]),
  cornice("cornice-round", "Yumaloq karniz", [[0, 0], [1, 0], [1, 0.1], [0.94, 0.1], ...bulge([0.94, 0.14], [0.2, 0.86]), [0.14, 0.86], ...roll(0.12, 0.88, 1, 0.08), [0, 1]]),
  cornice("cornice-cove", "Botiq karniz", [[0, 0], [1, 0], [1, 0.14], ...roll(0.92, 0.14, 0.3, 0.09), [0.86, 0.3], ...cove([0.84, 0.32], [0.18, 0.86]), ...roll(0.16, 0.86, 1, 0.08), [0, 1]]),
  cornice("cornice-wave", "To'lqinsimon karniz", [[0, 0], [1, 0], [1, 0.1], ...wave([0.95, 0.12], [0.12, 0.9]), [0.12, 1], [0, 1]]),
  cornice("cornice-double", "Qo'sh valikli karniz", [[0, 0], [1, 0], [1, 0.08], [0.78, 0.08], ...roll(0.78, 0.1, 0.46, 0.2), [0.58, 0.48], [0.58, 0.54], ...roll(0.46, 0.56, 0.92, 0.2), [0.2, 0.94], [0.2, 1], [0, 1]], { height: 28 }),
  // Nomi va o'lchami taxminiy: zavodnikilar kelgach shu yerda almashtiriladi
  cornice("cornice-ironex-1", "IRONEX karniz 1", traced(750, [
    [0, 260], ...arc([4, 262], [161, 467], 72), [239, 468], ...arc([239, 470], [354, 712], -93), [356, 800], [411, 800], [428, 940], [390, 1000],
  ]), { height: 25, depth: 11 }),
  cornice("cornice-ironex-2", "IRONEX karniz 2", traced(385, [
    [0, 255], [70, 268], [58, 342], ...arc([60, 344], [147, 612], 90), [195, 640], ...arc([195, 642], [269, 905], -88), [245, 1028], [165, 1080],
  ]), { height: 30, depth: 8 }),
  cornice("cornice-ironex-3", "IRONEX karniz 3", traced(520, [
    [0, 170], [80, 172], [80, 275], [160, 277], ...arc([160, 280], [195, 620], -80), [75, 706], ...arc([75, 710], [75, 1146], 105),
    [160, 1181], [165, 1351], [275, 1353], [280, 1526], [130, 1686],
  ]), { height: 35, depth: 8 }),
];

/** Mansard tepasiga ham o'sha karnizlar qo'yiladi: pastdagidan alohida tanlanadi */
export const TRIMS: Trim[] = [
  ...BASE_TRIMS,
  ...BASE_TRIMS.filter(({ place }) => place === "cornice").map((trim): Trim => ({ ...trim, id: `${trim.id}-top`, name: `${trim.name}, mansard tepasi`, place: "break", group: "break" })),
];
export const isCornice = ({ place }: Trim) => place === "cornice" || place === "break";

/** Hisobga qo'shilgan detal: o'lchamlarini mijoz o'zgartirishi mumkin */
export type ChosenTrim = Pick<Trim, "id" | "length" | "overlap" | "height"> & {
  /** Umumiy uzunlik, metr. null: uy rejasidan hisoblanadi */
  metres: number | null;
  /** Karnizning devordan chiqishi, sm. null: tom karnizi bo'yicha */
  depth: number | null;
  /** Karniz rangi. null: tom rangida */
  ral: Ral | null;
};

export const trimOf = (id: string) => TRIMS.find((trim) => trim.id === id)!;
/** "Kon'yok (1 m)": nomi bitta detal uzunligi bilan */
export const trimName = ({ id, length }: Pick<Trim, "id" | "length">) => `${trimOf(id).name} (${formatDecimal(length)}\u00a0m)`;
/** Detal rangi: o'ziniki tanlanmagan bo'lsa, tomniki */
export const trimHex = (chosen: ChosenTrim | undefined, roofHex: string) => (chosen?.ral ? colorOf(chosen.ral).hex : roofHex);
/** Shu joyga tanlangan detal */
export const trimAt = (chosen: ChosenTrim[], place: TrimPlace) => chosen.find(({ id }) => trimOf(id).place === place);

/** Qo'shadi yoki olib tashlaydi. Shu guruhdagi oldingi detal o'rniga yangisi turadi. */
export function toggleTrim(chosen: ChosenTrim[], trim: Trim): ChosenTrim[] {
  const others = chosen.filter(({ id }) => trimOf(id).group !== trim.group);
  if (chosen.some(({ id }) => id === trim.id)) return others;
  const { id, length, overlap, height, depth = null } = trim;
  return [...others, { id, length, overlap, height, metres: null, depth, ral: null }];
}
