import type { Point, Polygon } from "../calc/polygon";
import type { ArchSpot } from "../calc/arches";
import { endWalls, wallAt } from "../calc/roof";

/** Uy rejasi. Hamma burchaklar to'g'ri: devorlar faqat yotiq yoki tik ketadi. */
export type Plan = {
  points: Polygon;
  closed: boolean;
  /** Qiyalik tushmaydigan devorlar raqami */
  gables: number[];
  /** Bitta qiyalikli tom */
  shed: boolean;
  /** Mansarddagi arkalar. Oddiy tomda ko'rinmaydi, lekin eslab qolinadi. */
  arches: ArchSpot[];
};

export type ShapeKey = "rect" | "l" | "t" | "u";
export const SHAPES: Record<ShapeKey, { name: string; points: Polygon }> = {
  rect: { name: "To'rtburchak", points: [[0, 0], [12, 0], [12, 8], [0, 8]] },
  l: { name: "Г shaklida", points: [[0, 0], [13, 0], [13, 13], [6, 13], [6, 7], [0, 7]] },
  t: { name: "Т shaklida", points: [[0, 0], [16, 0], [16, 7], [11, 7], [11, 13], [5, 13], [5, 7], [0, 7]] },
  u: { name: "П shaklida", points: [[0, 0], [16, 0], [16, 13], [11, 13], [11, 6], [5, 6], [5, 13], [0, 13]] },
};

/** Devor uzunligi chegarasi, sm */
export const WALL_LIMIT = { min: 1, max: 50_000 };
const MAX_WALLS = 40;

/** To'rtburchak uy ikki qiyalikli tom bilan ochiladi, qolgan shakllar to'rt qiyalikli */
export function planOf(shape: ShapeKey): Plan {
  const plan: Plan = { points: SHAPES[shape].points, closed: true, gables: [], shed: false, arches: [] };
  return shape === "rect" ? withSlopes(plan, 2) : plan;
}
export const EMPTY_PLAN: Plan = { points: [], closed: false, gables: [], shed: false, arches: [] };

const isStraight = (p: Point, q: Point, r: Point) => (p[0] === q[0] && q[0] === r[0]) || (p[1] === q[1] && q[1] === r[1]);
const round = (value: number) => Math.round(value * 1000) / 1000;

/** To'rdagi (0,5 m) eng yaqin nuqta. Devor faqat yotiq yoki tik ketadi. */
export function snapPoint(points: Polygon, point: Point): Point {
  const [x, y] = point.map((value) => Math.round(value * 2) / 2);
  const last = points.at(-1);
  if (!last) return [x, y];
  return Math.abs(x - last[0]) > Math.abs(y - last[1]) ? [x, last[1]] : [last[0], y];
}

/** Chizilayotgan rejaga burchak qo'shadi. Bir chiziqdagi oldingi burchak kerak bo'lmay qoladi. */
export function addPoint(points: Polygon, point: Point): Polygon {
  const last = points.at(-1);
  const previous = points.at(-2);
  if (last && Math.hypot(point[0] - last[0], point[1] - last[1]) < 0.005) return points;
  if (last && previous && isStraight(previous, last, point)) return [...points.slice(0, -1), point];
  return [...points, point];
}

/** Devorlar kesishmasin va har burchakda yo'nalish o'zgarsin */
export function isValid(points: Polygon) {
  if (points.length < 4 || points.length > MAX_WALLS) return false;
  const walls = points.map((_, index) => wallAt(points, index));
  const touch = ([a, b]: [Point, Point], [c, d]: [Point, Point]) => ([0, 1] as const).every((axis) =>
    Math.max(Math.min(a[axis], b[axis]), Math.min(c[axis], d[axis])) <= Math.min(Math.max(a[axis], b[axis]), Math.max(c[axis], d[axis])));
  return walls.every((wall, index) => {
    const [a, b] = wall;
    if ((a[0] !== b[0]) === (a[1] !== b[1])) return false;
    return walls.slice(index + 2).every((other, offset) => (index === 0 && index + 2 + offset === walls.length - 1) || !touch(wall, other));
  });
}

/** Oxirgi burchakni boshiga ulaydi. Kontur chiqmasa null. */
export function closePoints(points: Polygon): Polygon | null {
  if (points.length < 3) return null;
  const first = points[0];
  const last = points.at(-1)!;
  let closed = points;
  if (last[0] !== first[0] && last[1] !== first[1]) {
    const cameDown = points.at(-2)![0] === last[0];
    closed = addPoint(closed, cameDown ? [first[0], last[1]] : [last[0], first[1]]);
  }
  const end = closed.at(-1)!;
  if (end[0] === first[0] && end[1] === first[1]) closed = closed.slice(0, -1);
  if (closed.length > 2 && isStraight(closed.at(-1)!, closed[0], closed[1])) closed = closed.slice(1);
  if (closed.length > 2 && isStraight(closed.at(-2)!, closed.at(-1)!, closed[0])) closed = closed.slice(0, -1);
  return isValid(closed) ? closed : null;
}

/** Devorni uzaytiradi yoki qisqartiradi: undan narida turgan hamma narsa birga suriladi. Sig'masa null. */
export function resizeWall(points: Polygon, index: number, length: number): Polygon | null {
  const [a, b] = wallAt(points, index);
  const axis = a[1] === b[1] ? 0 : 1;
  const direction = Math.sign(b[axis] - a[axis]);
  const old = Math.abs(b[axis] - a[axis]);
  const change = length - old;
  const move = (shift: (value: number) => number) => points.map((point): Point =>
    axis === 0 ? [round(shift(point[0])), point[1]] : [point[0], round(shift(point[1]))]);

  const isBeyond = (value: number) => (value - b[axis]) * direction > -1e-6;
  const behind = Math.max(...points.map((point) => point[axis]).filter((value) => !isBeyond(value)).map((value) => value * direction));
  const shifted = move((value) => (isBeyond(value) ? value + change * direction : value));
  if ((b[axis] + change * direction) * direction > behind + 0.001 && isValid(shifted)) return shifted;

  // Surilganda devorlar kesishsa, shu devor oralig'idagi burchaklar mutanosib siqiladi
  const from = Math.min(a[axis], b[axis]);
  const squeezed = move((value) => {
    if (value <= from) return value;
    return value >= from + old ? value + change : from + ((value - from) * length) / old;
  });
  return isValid(squeezed) ? squeezed : null;
}

/** Hozirgi reja nechta qiyalikli tomga to'g'ri keladi. Aralash holatda null. */
export function slopeCount({ points, gables, shed }: Plan) {
  if (shed) return 1;
  if (gables.length === 0) return 4;
  if (gables.length === endWalls(points).length) return 2;
  return gables.length === 1 ? 3 : null;
}

export function withSlopes(plan: Plan, count: number): Plan {
  const ends = endWalls(plan.points);
  return { ...plan, shed: count === 1, gables: count === 2 ? ends : count === 3 ? ends.slice(0, 1) : [] };
}
