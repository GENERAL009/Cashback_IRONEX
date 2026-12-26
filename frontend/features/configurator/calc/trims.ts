import { type ChosenTrim, type Trim, trimOf } from "../trims";
import { joinRanges } from "./polygon";
import type { EdgeKind, RoofEdge, Vector } from "./roof";
import type { Opening, Wall } from "./walls";

export type Run = { a: Vector; b: Vector; length: number };

/** Bir chiziqda ketma-ket yotgan bo'laklarni butun tomonga birlashtiradi */
export function runsOf(edges: RoofEdge[], kind: EdgeKind): Run[] {
  const lines = new Map<string, { direction: Vector; foot: Vector; spans: [number, number][] }>();
  for (const { a, b } of edges.filter((edge) => edge.kind === kind)) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    let direction = a.map((value, axis) => (b[axis] - value) / length) as Vector;
    if (direction.find((value) => Math.abs(value) > 1e-4)! < 0) direction = direction.map((value) => -value) as Vector;
    const along = (point: Vector) => point.reduce((sum, value, axis) => sum + value * direction[axis], 0);
    // Chiziqning koordinata boshiga eng yaqin nuqtasi: bir chiziqdagi bo'laklarda bir xil
    const foot = a.map((value, axis) => value - direction[axis] * along(a)) as Vector;
    const key = [...direction, ...foot].map((value) => Math.round(value * 200)).join();
    const line = lines.get(key) ?? { direction, foot, spans: [] };
    line.spans.push([along(a), along(b)].sort((p, q) => p - q) as [number, number]);
    lines.set(key, line);
  }

  return [...lines.values()].flatMap(({ direction, foot, spans }) => {
    const at = (distance: number) => foot.map((value, axis) => value + direction[axis] * distance) as Vector;
    return joinRanges(spans, 0.02).map(([from, to]) => ({ a: at(from), b: at(to), length: to - from }));
  });
}

/** Bitta tomonga nechta detal ketadi: har ulanishda `overlap` metr ustma-ust tushadi */
function barsFor(length: number, bar: number, overlap: number) {
  return length > 0.01 ? Math.max(1, Math.ceil((length - overlap) / (bar - overlap) - 1e-6)) : 0;
}

export type TrimContext = {
  edges: RoofEdge[];
  walls: Wall[];
  openings: Opening[];
  windows: { count: number; width: number };
  /** Qoldiqlar keyingi tomonda ishlatiladi: detallar umumiy uzunlikdan sanaladi */
  byTotalLength: boolean;
};

const DOOR_WIDTH = 1.3;

/** Detal turadigan tomonlar uzunligi, metr */
function sidesOf(trim: Trim, { edges, walls, openings }: TrimContext) {
  const lengthsOf = (kind: EdgeKind) => runsOf(edges, kind).map(({ length }) => length);
  switch (trim.place) {
    case "ridge": return [...lengthsOf("ridge"), ...lengthsOf("hip")];
    case "snow":
    case "cornice": return lengthsOf("eave");
    case "plinth": {
      const door = openings.find(({ kind }) => kind === "door")?.wall;
      return walls.map(({ length }, index) => Math.max(0, length - (index === door ? DOOR_WIDTH : 0)));
    }
    case "sill": return [];
    default: return lengthsOf(trim.place);
  }
}

export type CountedTrim = { trim: Trim; chosen: ChosenTrim; count: number; metres: number };

export function countTrim(chosen: ChosenTrim, context: TrimContext): CountedTrim {
  const trim = trimOf(chosen.id);
  const bar = Math.max(0.3, chosen.length || trim.length);
  const overlap = Math.min(bar / 2, Math.max(0, chosen.overlap) / 100);
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

  if (trim.place === "sill" && chosen.metres === null) {
    const { count, width } = context.windows;
    // Suv qaytargich derazaning ikki yonidan 5 sm dan chiqib turadi
    const one = width + 0.1;
    const perBar = Math.floor(bar / one + 1e-6);
    return { trim, chosen, count: perBar > 0 ? Math.ceil(count / perBar) : count * barsFor(one, bar, overlap), metres: count * one };
  }
  const sides = chosen.metres === null ? sidesOf(trim, context) : [chosen.metres];
  const metres = sum(sides);
  const count = context.byTotalLength ? barsFor(metres, bar, overlap) : sum(sides.map((side) => barsFor(side, bar, overlap)));
  return { trim, chosen, count, metres };
}
