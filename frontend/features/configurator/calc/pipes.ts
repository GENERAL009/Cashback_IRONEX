import type { Point } from "./polygon";
import type { Roof } from "./roof";
import { runsOf } from "./trims";
import type { Opening, Wall } from "./walls";

/** Karnizlar umumiy uzunligi, metr: tarnov shuncha ketadi */
export const eavesLength = (roof: Roof) => runsOf(roof.edges, "eave").reduce((sum, { length }) => sum + length, 0);

/** Suv tushadigan quvurlar: har 10 m karnizga bitta, kamida ikkita */
export const pipeCount = (roof: Roof) => Math.max(2, Math.ceil(eavesLength(roof) / 10));

export type PipeSpot = { wall: Wall; along: number };

/** Quvur burchakdan shuncha narida tushadi */
const CORNER = 0.25;

/** Quvurlar joyi: avval uy burchaklari, yetmasa derazalar oralig'i. Ichki burchakda tarnov yo'q, u yerga quyilmaydi. */
export function pipeSpots(walls: Wall[], openings: Opening[], count: number): PipeSpot[] {
  const turnsOut = (wall: Wall, other: Wall, end: Point) => {
    const far = other.a[0] === end[0] && other.a[1] === end[1] ? other.b : other.a;
    return (far[0] - end[0]) * wall.outward[0] + (far[1] - end[1]) * wall.outward[1] < 0;
  };
  const eaves = walls.map((wall, index) => ({ wall, index })).filter(({ wall }) => wall.hasEave && wall.length > 1);
  const starts = eaves.filter(({ wall, index }) => turnsOut(wall, walls.at(index - 1)!, wall.a)).map(({ wall }) => ({ wall, along: CORNER }));
  const ends = eaves.filter(({ wall, index }) => turnsOut(wall, walls[(index + 1) % walls.length], wall.b)).map(({ wall }) => ({ wall, along: wall.length - CORNER }));
  const between = eaves.flatMap(({ wall, index }) => {
    const centers = [...new Set(openings.filter((opening) => opening.wall === index).map(({ along }) => along))].sort((p, q) => p - q);
    return centers.slice(1).map((along, step) => ({ wall, along: (along + centers[step]) / 2 }));
  });
  // Oraliqdagilar uy bo'ylab teng taqsimlanadi, bir devorga to'planmaydi
  const place = ({ wall, along }: PipeSpot) => [0, 1].map((axis) => wall.a[axis] + ((wall.b[axis] - wall.a[axis]) * along) / wall.length);
  const chosen: PipeSpot[] = [];
  for (const spot of [...starts, ...ends]) {
    const [x, y] = place(spot);
    if (chosen.length < count && chosen.every((other) => Math.hypot(place(other)[0] - x, place(other)[1] - y) > 1)) chosen.push(spot);
  }
  const missing = Math.min(count - chosen.length, between.length);
  return [...chosen, ...Array.from({ length: missing }, (_, index) => between[Math.floor(((index + 0.5) * between.length) / missing)])];
}
