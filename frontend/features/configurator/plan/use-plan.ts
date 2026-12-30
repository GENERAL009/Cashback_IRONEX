"use client";

import { useReducer } from "react";
import { freeSpot, MAX_ARCHES } from "../calc/arches";
import { type Point, rangeOf } from "../calc/polygon";
import { wallAt } from "../calc/roof";
import { addPoint, closePoints, EMPTY_PLAN, type Plan, planOf, resizeWall, type ShapeKey, snapPoint, WALL_LIMIT, withSlopes } from "./plan";

/** Rejaning ekranda ko'rinadigan kvadrat qismi, metr */
export type Frame = { x: number; y: number; span: number };
export type PlanState = {
  plan: Plan;
  /** Oxirgi tugallangan reja: yangisi chizilayotganda ham 3D da uy turadi */
  house: Plan;
  past: Plan[];
  selected: number | null;
  error: string | null;
  frame: Frame;
};

export type PlanAction =
  | { type: "draw"; direction: Point; length: number | null }
  | { type: "tap"; point: Point }
  | { type: "close" | "undo" | "clear" | "toggle-gable" }
  | { type: "shape"; shape: ShapeKey }
  | { type: "slopes"; count: number }
  | { type: "select"; wall: number | null }
  | { type: "resize"; length: number | null }
  /** Tanlangan devor tomoniga arka */
  | { type: "add-arch" }
  /** `spot`: `Plan.arches` dagi raqami */
  | { type: "move-arch"; spot: number; along: number }
  | { type: "remove-arch"; spot: number };

const ERRORS = {
  length: "Uzunlikni 1 dan 50 000 sm gacha yozing",
  outline: "Kontur chiqmadi: devorlar kesishgan yoki burchaklar kam",
  short: "Bu uzunlikda uy chiqmaydi. Sal kattaroq yozing",
};
const HISTORY = 60;

function frameOf({ points, closed }: Plan): Frame {
  if (points.length === 0) return { x: -2.4, y: -2.4, span: 24 };
  const [left, right] = rangeOf(points, 0);
  const [top, bottom] = rangeOf(points, 1);
  // Chetda devor uzunligi yozuviga joy qoladi
  const span = Math.max(right - left, bottom - top, closed ? 5 : 20) * 1.45;
  return { x: (left + right - span) / 2, y: (top + bottom - span) / 2, span };
}

const toMetres = (length: number | null) =>
  length !== null && length >= WALL_LIMIT.min && length <= WALL_LIMIT.max ? Math.round(length) / 100 : null;
const round = (value: number) => Math.round(value * 100) / 100;

function reduce(state: PlanState, action: PlanAction): PlanState {
  const { plan, past, selected } = state;
  const fail = (error: string): PlanState => ({ ...state, error });
  const houseOf = (next: Plan) => (next.closed ? next : state.house);
  /** `keepFrame`: barmoq bilan chizayotganda to'r siljimaydi */
  const commit = (next: Plan, keepFrame = false): PlanState => ({
    plan: next,
    house: houseOf(next),
    past: [...past, plan].slice(-HISTORY),
    selected: next.closed && plan.closed ? selected : null,
    error: null,
    frame: keepFrame ? state.frame : frameOf(next),
  });

  switch (action.type) {
    case "draw": {
      const length = toMetres(action.length);
      if (length === null) return fail(ERRORS.length);
      // Tayyor rejada strelka bosilsa, yangi uy boshlanadi. Eskisi "Orqaga" bilan qaytadi.
      const points = plan.closed || plan.points.length === 0 ? [[0, 0] as Point] : plan.points;
      const [x, y] = points.at(-1)!;
      const next: Point = [round(x + action.direction[0] * length), round(y + action.direction[1] * length)];
      return commit({ ...EMPTY_PLAN, points: addPoint(points, next) });
    }
    case "tap": {
      return commit({ ...plan, points: addPoint(plan.points, snapPoint(plan.points, action.point)) }, true);
    }
    case "close": {
      const points = closePoints(plan.points);
      return points ? commit({ ...EMPTY_PLAN, points, closed: true }) : fail(ERRORS.outline);
    }
    case "undo": {
      const previous = past.at(-1);
      if (!previous) return state;
      return { plan: previous, house: houseOf(previous), past: past.slice(0, -1), selected: null, error: null, frame: frameOf(previous) };
    }
    case "clear": return commit(EMPTY_PLAN);
    case "shape": return { ...commit(planOf(action.shape)), selected: null };
    case "slopes": return commit(withSlopes(plan, action.count));
    case "select": return { ...state, selected: action.wall, error: null };
    case "toggle-gable": {
      if (selected === null) return state;
      const gables = plan.gables.includes(selected) ? plan.gables.filter((wall) => wall !== selected) : [...plan.gables, selected];
      return commit({ ...plan, gables, shed: false });
    }
    case "resize": {
      if (selected === null) return state;
      const length = toMetres(action.length);
      if (length === null) return fail(ERRORS.length);
      const points = resizeWall(plan.points, selected, length);
      return points ? commit({ ...plan, points }) : fail(ERRORS.short);
    }
    case "add-arch": {
      if (selected === null || plan.arches.length >= MAX_ARCHES) return state;
      const [a, b] = wallAt(plan.points, selected);
      const taken = plan.arches.filter(({ wall }) => wall === selected).map(({ along }) => along);
      const along = freeSpot(Math.hypot(b[0] - a[0], b[1] - a[1]), taken);
      return commit({ ...plan, arches: [...plan.arches, { wall: selected, along }] });
    }
    case "move-arch": {
      // Surgichning har qadami tarixga yozilmaydi: "Orqaga" arka qo'yilishidan oldinga qaytaradi
      const next = { ...plan, arches: plan.arches.map((arch, index) => (index === action.spot ? { ...arch, along: action.along } : arch)) };
      return { ...state, plan: next, house: next };
    }
    case "remove-arch": return commit({ ...plan, arches: plan.arches.filter((_, index) => index !== action.spot) });
  }
}

export const usePlan = (initial = planOf("l")) => useReducer(reduce, initial, (plan): PlanState => (
  { plan, house: plan, past: [], selected: null, error: null, frame: frameOf(plan) }
));
