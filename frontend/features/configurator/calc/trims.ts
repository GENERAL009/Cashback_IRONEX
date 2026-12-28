import { type ChosenTrim, type Trim, trimOf } from "../trims";
import { joinRanges } from "./polygon";
import type { EdgeKind, RoofEdge, Vector } from "./roof";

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
  /** Qoldiqlar keyingi tomonda ishlatiladi: detallar umumiy uzunlikdan sanaladi */
  byTotalLength: boolean;
};

/** Detal turadigan tomonlar uzunligi, metr */
function sidesOf(trim: Trim, { edges }: TrimContext) {
  const lengthsOf = (kind: EdgeKind) => runsOf(edges, kind).map(({ length }) => length);
  switch (trim.place) {
    case "ridge": return [...lengthsOf("ridge"), ...lengthsOf("hip")];
    // Oddiy tarnovdek umumiy uzunlikdan sanaladi
    case "gutter": return [lengthsOf("eave").reduce((sum, length) => sum + length, 0)];
    case "snow":
    case "cornice": return lengthsOf("eave");
    default: return lengthsOf(trim.place);
  }
}

export type CountedTrim = { trim: Trim; chosen: ChosenTrim; count: number; metres: number };

export function countTrim(chosen: ChosenTrim, context: TrimContext): CountedTrim {
  const trim = trimOf(chosen.id);
  const bar = Math.max(0.3, chosen.length || trim.length);
  const overlap = Math.min(bar / 2, Math.max(0, chosen.overlap) / 100);
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

  const sides = chosen.metres === null ? sidesOf(trim, context) : [chosen.metres];
  const metres = sum(sides);
  const count = context.byTotalLength ? barsFor(metres, bar, overlap) : sum(sides.map((side) => barsFor(side, bar, overlap)));
  return { trim, chosen, count, metres };
}
