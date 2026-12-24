import { BufferAttribute, BufferGeometry } from "three";
import type { ProfileKey } from "./catalog";

type Shape = {
  /** Bitta to'lqin eni va balandligi, metr. Uzoqdan ko'rinishi uchun haqiqiysidan yirikroq. */
  pitch: number;
  depth: number;
  /** Bitta to'lqin kesimi: [eni bo'yicha ulush, balandlik ulushi] */
  section: [number, number][];
  /** Cherepitsada qatorlar oralig'i */
  row?: number;
};

const wave = (steps: number): [number, number][] =>
  Array.from({ length: steps }, (_, index) => [index / steps, (1 - Math.cos((2 * Math.PI * index) / steps)) / 2]);

const SHAPES: Record<ProfileKey, Shape> = {
  trapetsiya: { pitch: 0.28, depth: 0.06, section: [[0, 0], [0.36, 0], [0.46, 1], [0.78, 1], [0.88, 0]] },
  tolqin: { pitch: 0.22, depth: 0.05, section: wave(8) },
  cherepitsa: { pitch: 0.3, depth: 0.05, section: wave(8), row: 0.42 },
};
const ROW_LIFT = 0.045;

/** Kesim nuqtalari butun eni bo'ylab: [x, z] */
function crossSection(width: number, { pitch, depth, section }: Shape) {
  const count = Math.max(1, Math.round(width / pitch));
  const step = width / count;
  const points: [number, number][] = [];
  for (let index = 0; index < count; index++) {
    for (const [offset, height] of section) points.push([(index + offset) * step - width / 2, height * depth]);
  }
  points.push([width / 2, 0]);
  return points;
}

/** Uzunlik bo'ylab qatorlar: [y, ko'tarilish]. Cherepitsada har qatorning pastki cheti ko'tarilgan. */
function rowsOf(length: number, row?: number): [number, number][] {
  if (!row) return [[0, 0], [length, 0]];
  const count = Math.round(length / row);
  return Array.from({ length: count }, (_, index): [number, number][] => [
    [(index * length) / count, ROW_LIFT],
    [((index + 1) * length) / count, 0],
  ]).flat();
}

/**
 * Profil listi: to'lqin X bo'ylab, uzunlik Y bo'ylab, bo'rtma Z tomonga.
 * `top` berilsa, listning yuqori cheti shu chiziq bo'yicha qirqiladi (uy yon devorining uchburchagi).
 */
export function sheetGeometry(width: number, length: number, profile: ProfileKey, top?: (x: number) => number) {
  const shape = SHAPES[profile];
  const section = crossSection(width, shape);
  const rows = rowsOf(length, shape.row);
  const vertices: number[] = [];
  const point = ([x, z]: [number, number], [y, lift]: [number, number]) =>
    [x, top ? (y / length) * top(x) : y, z + lift];

  for (let row = 0; row < rows.length - 1; row++) {
    for (let index = 0; index < section.length - 1; index++) {
      const [a, b, c, d] = [
        point(section[index], rows[row]), point(section[index + 1], rows[row]),
        point(section[index + 1], rows[row + 1]), point(section[index], rows[row + 1]),
      ];
      vertices.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(vertices), 3));
  geometry.computeVertexNormals();
  return geometry;
}
