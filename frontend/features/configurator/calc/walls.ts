import { clip, contains, type Point, type Polygon, rangeOf, type Rectangle } from "./polygon";
import { type Roof, type RoofEdge, type Vector, wallAt } from "./roof";
import type { Surface } from "./sheets";

/** Sokol balandligi, metr. Devor listi shundan boshlanadi. */
export const PLINTH = 0.4;
/** Tom listi devor ustida, reyka qalinligida ko'tarilib turadi */
const ROOF_GAP = 0.05;

/** Devor yoki panjaraning to'g'ri bo'lagi. `outward`: tashqariga qaragan yo'nalish. */
export type Line = { a: Point; b: Point; outward: Point };
export type Wall = Line & {
  length: number;
  /** Tom shu devor tomonga tushadi */
  hasEave: boolean;
};

/** Tomning pastki cheti yerdan shu balandlikda */
export const eaveLevel = (roof: Roof, wallHeight: number) => wallHeight - roof.drop + ROOF_GAP;

export function wallsOf(plan: Polygon, roof: Roof): Wall[] {
  return plan.map((_, index) => {
    const [a, b] = wallAt(plan, index);
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const side: Point = [(b[1] - a[1]) / length, -(b[0] - a[0]) / length];
    const [mx, my] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const outward: Point = contains(plan, mx + side[0] * 0.05, my + side[1] * 0.05) ? [-side[0], -side[1]] : side;
    const rise = roof.heightAt(mx - outward[0] * 1e-3, my - outward[1] * 1e-3);
    return { a, b, length, outward, hasEave: rise < roof.wallRise + 0.05 };
  });
}

/** Tik yuza. Tashqaridan qaraganda u chapdan o'ngga yuradi. */
function upright({ a, b, outward }: Line, base: number) {
  const [from, to] = (b[0] - a[0]) * outward[1] > (b[1] - a[1]) * outward[0] ? [a, b] : [b, a];
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const direction: Point = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  const surface: Omit<Surface, "polygons"> = { origin: [from[0], base, from[1]], u: [direction[0], 0, direction[1]], v: [0, 1, 0] };
  return { from, direction, length, surface };
}

/** To'g'ri chiziq tom qirralarini kesib o'tadigan joylar, chiziq boshidan metrda */
function crossings([x, y]: Point, [dx, dy]: Point, length: number, edges: RoofEdge[]) {
  return edges.flatMap(({ a, b }) => {
    const [ex, ey] = [b[0] - a[0], b[2] - a[2]];
    const [rx, ry] = [a[0] - x, a[2] - y];
    const area = dx * ey - dy * ex;
    if (Math.abs(area) < 1e-9) return [];
    const along = (rx * ey - ry * ex) / area;
    const share = (rx * dy - ry * dx) / area;
    return share > -1e-6 && share < 1 + 1e-6 && along > 1e-3 && along < length - 1e-3 ? [along] : [];
  });
}

/** Devor yuzasi `base` balandlikdan tomgacha: uchburchak devor yuqorisi tomga qarab chiqadi */
export function wallSurface(wall: Wall, roof: Roof, wallHeight: number, base: number): Surface {
  const { from, direction, length, surface } = upright(wall, base);
  // Tom balandligi devorning ichki tomonidan olinadi, chegarada ikkilanmasin
  const inner: Point = [from[0] - wall.outward[0] * 1e-3, from[1] - wall.outward[1] * 1e-3];
  const level = wallHeight - roof.drop;
  const top = (along: number) => {
    const inside = Math.min(Math.max(along, 1e-3), length - 1e-3);
    return Math.max(wallHeight, level + roof.heightAt(inner[0] + direction[0] * inside, inner[1] + direction[1] * inside)) - base;
  };
  const stops = [0, ...crossings(inner, direction, length, roof.edges).sort((p, q) => p - q), length];
  return { ...surface, polygons: [[[0, 0], [length, 0], ...stops.toReversed().map((along): Point => [along, top(along)])]] };
}

/** Devorning list bilan yopiladigan qismi. Mansard tushgan devorning yuqorisi tom orqasida qoladi, u yerga list ketmaydi. */
export function claddingOf(wall: Wall, roof: Roof, wallHeight: number): Surface {
  const surface = wallSurface(wall, roof, wallHeight, PLINTH);
  const roofLine = wallHeight - roof.drop + roof.wallRise - PLINTH;
  const hasGable = surface.polygons[0].some(([, height]) => height > roofLine + 0.01);
  return hasGable ? surface : { ...surface, polygons: surface.polygons.map((polygon) => clip(polygon, 0, -1, wallHeight - PLINTH)) };
}

export type Opening = { wall: number; kind: "door" | "window"; along: number; center: number };

/** Har 3 metrga bitta deraza, old devorda eshik. Baland devorda derazalar ikki qator. */
export function openingsOf(walls: Wall[], wallHeight: number): Opening[] {
  const front = walls.reduce((best, { a, b }, index) => (a[1] === b[1] && (best < 0 || a[1] > walls[best].a[1]) ? index : best), -1);
  const rows = wallHeight >= 5 ? [1.65, 4.2] : [Math.min(1.7, wallHeight - 0.85)];
  return walls.flatMap(({ length }, wall) => {
    const count = Math.floor(length / 3);
    return Array.from({ length: count }, (_, index) => {
      const along = ((index + 0.5) / count) * length;
      const isDoor = wall === front && index === Math.floor(count / 2);
      return isDoor
        ? [{ wall, kind: "door" as const, along, center: 1.15 }]
        : rows.map((center) => ({ wall, kind: "window" as const, along, center }));
    }).flat();
  });
}

/** Panjara uydan shuncha narida, darvoza old tomon o'rtasida */
const YARD = 4;
export const GATE = 4;

export function yardOf(plan: Polygon): Rectangle {
  const [left, right] = rangeOf(plan, 0);
  const [back, front] = rangeOf(plan, 1);
  return [left - YARD, back - YARD, right + YARD, front + YARD];
}

/** Panjaraning to'g'ri bo'laklari: orqa, ikki yon va darvozaning ikki tomoni */
export function fenceLines(plan: Polygon): Line[] {
  const [x0, y0, x1, y1] = yardOf(plan);
  const middle = (x0 + x1) / 2;
  return [
    { a: [x0, y0], b: [x1, y0], outward: [0, -1] },
    { a: [x0, y0], b: [x0, y1], outward: [-1, 0] },
    { a: [x1, y0], b: [x1, y1], outward: [1, 0] },
    { a: [x0, y1], b: [middle - GATE / 2, y1], outward: [0, 1] },
    { a: [middle + GATE / 2, y1], b: [x1, y1], outward: [0, 1] },
  ];
}

/** Devordagi nuqta: boshidan `along` metr narida, `height` balandlikda, tashqariga `out` metr chiqib */
export function pointOnWall({ a, b, length, outward }: Wall, along: number, height: number, out: number): Vector {
  const share = along / length;
  return [a[0] + (b[0] - a[0]) * share + outward[0] * out, height, a[1] + (b[1] - a[1]) * share + outward[1] * out];
}

export const lineLength = ({ a, b }: Line) => Math.hypot(b[0] - a[0], b[1] - a[1]);

export function fenceSurface(line: Line, height: number): Surface {
  const { length, surface } = upright(line, 0.1);
  return { ...surface, polygons: [[[0, 0], [length, 0], [length, height], [0, height]]] };
}
