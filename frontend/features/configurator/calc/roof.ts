import { areaOf, clip, maxRectangles, type Point, type Polygon, type Rectangle } from "./polygon";

/** Fazodagi nuqta: [x, balandlik, y], metr */
export type Vector = [x: number, height: number, y: number];
/** Qiyalik tekisligi: a·x + b·y + c. Balandlik tomning pastki chetidan o'lchanadi. */
export type Plane = [a: number, b: number, c: number];
export type RoofFace = { polygon: Polygon; plane: Plane };

/** ridge: kon'yok, hip: qirra, valley: endova, break: mansard sinishi, eave: karniz, verge: yon chet, top: devorga tutashuv */
export type EdgeKind = "ridge" | "hip" | "valley" | "break" | "eave" | "verge" | "top";
export type RoofEdge = { kind: EdgeKind; a: Vector; b: Vector };

export type RoofOptions = {
  pitch: number;
  overhang: number;
  /** Bitta qiyalikli tom */
  shed: boolean;
  mansard: { height: number; pitch: number } | null;
};

export type Roof = {
  faces: RoofFace[];
  edges: RoofEdge[];
  area: number;
  height: number;
  /** Karniz devordan chiqqani uchun tom cheti devor ustidan shuncha past turadi */
  drop: number;
  /** Tomning karnizli devor ustidagi balandligi. Mansardda pastki qism tik, shuning uchun `drop` dan katta. */
  wallRise: number;
  /** Karnizdan boshlangan qiyalik tikligi: 1 m ichkariga shuncha metr */
  lowerSlope: number;
  heightAt: (x: number, y: number) => number;
  /** Nuqta tom ostidami */
  covers: (x: number, y: number) => boolean;
};

const NEAR = 1e-6;
const tangent = (degrees: number) => Math.tan((degrees * Math.PI) / 180);
export const wallAt = (plan: Polygon, index: number): [Point, Point] => [plan[index], plan[(index + 1) % plan.length]];

/** To'rtburchak tomoni. O'q 0: tik chiziq (x o'zgarmaydi), 1: yotiq chiziq */
type Side = { axis: 0 | 1; at: number; from: number; to: number };
const sidesOf = ([x0, y0, x1, y1]: Rectangle): Side[] => [
  { axis: 0, at: x0, from: y0, to: y1 }, { axis: 0, at: x1, from: y0, to: y1 },
  { axis: 1, at: y0, from: x0, to: x1 }, { axis: 1, at: y1, from: x0, to: x1 },
];

function sideOfWall(plan: Polygon, index: number): Side {
  const [p, q] = wallAt(plan, index);
  const axis = Math.abs(p[0] - q[0]) < NEAR ? 0 : 1;
  const along = [p[1 - axis], q[1 - axis]];
  return { axis, at: p[axis], from: Math.min(...along), to: Math.max(...along) };
}

/** Tomonning yarmidan ko'pi qiyaliksiz devorga to'g'ri kelsa, u tomonga qiyalik tushmaydi */
function isGable(side: Side, gables: Side[]) {
  const covered = gables
    .filter(({ axis, at }) => axis === side.axis && Math.abs(at - side.at) < NEAR)
    .reduce((sum, { from, to }) => sum + Math.max(0, Math.min(side.to, to) - Math.max(side.from, from)), 0);
  return covered > (side.to - side.from) / 2;
}

/** Uyning chekka qisqa devorlari: ikki qiyalikli tomda shular uchburchak bo'lib ko'tariladi */
export function endWalls(plan: Polygon) {
  const rectangles = maxRectangles(plan);
  return plan.flatMap((_, index) => {
    const wall = sideOfWall(plan, index);
    const isEnd = rectangles.some((rectangle) => {
      const width = rectangle[2] - rectangle[0];
      const depth = rectangle[3] - rectangle[1];
      const isShort = wall.axis === 0 ? depth <= width : width < depth;
      return isShort && sidesOf(rectangle).some(({ axis, at, from, to }) =>
        axis === wall.axis && Math.abs(at - wall.at) < NEAR && Math.abs(from - wall.from) < NEAR && Math.abs(to - wall.to) < NEAR);
    });
    return isEnd ? [index] : [];
  });
}

/** Pastki qismning tikligi: mansardda yuqorisidan yotiq bo'lmaydi */
const lowerSlope = ({ pitch, shed, mansard }: RoofOptions) =>
  mansard && !shed ? Math.max(tangent(pitch), tangent(mansard.pitch)) : tangent(pitch);

/** Rejaning bitta to'rtburchagi ustidagi tom: balandligi tekisliklarning eng pastkisi */
type Block = { outline: Rectangle; planes: Plane[] };

function blocksOf(plan: Polygon, gables: number[], options: RoofOptions): Block[] {
  const { overhang, shed, mansard } = options;
  const gableSides = gables.map((index) => sideOfWall(plan, index));
  const front = Math.max(...plan.map(([, y]) => y)) + overhang;
  const upper = tangent(options.pitch);
  const lower = lowerSlope(options);
  const breakAt = mansard && !shed ? overhang + mansard.height / lower : null;

  return maxRectangles(plan).map((rectangle) => {
    const [x0, y0, x1, y1] = rectangle;
    const outline: Rectangle = [x0 - overhang, y0 - overhang, x1 + overhang, y1 + overhang];
    // Har bir chetdan ichkariga masofa: qiyalik shu masofaga qarab ko'tariladi
    const inward: Plane[] = [[1, 0, -outline[0]], [-1, 0, outline[2]], [0, 1, -outline[1]], [0, -1, outline[3]]];
    const sloped = inward.filter((_, side) => !isGable(sidesOf(rectangle)[side], gableSides));
    const distances: Plane[] = shed ? [[0, -1, front]] : sloped.length ? sloped : inward;
    const planes = distances.flatMap(([a, b, c]): Plane[] => [
      [a * lower, b * lower, c * lower],
      ...(breakAt === null ? [] : [[a * upper, b * upper, c * upper + breakAt * (lower - upper)] as Plane]),
    ]);
    return { outline, planes };
  });
}

const insideOf = ([x0, y0, x1, y1]: Rectangle): Plane[] => [[1, 0, -x0], [-1, 0, x1], [0, 1, -y0], [0, -1, y1]];

/** Tom yuzasi: bloklar tomlarining eng balandi. Har bir tekislikdan boshqa blok ostida qolgan qismi kesib tashlanadi. */
function facesOf(blocks: Block[]): RoofFace[] {
  return blocks.flatMap(({ outline, planes }, own) => planes.flatMap((plane) => {
    const [x0, y0, x1, y1] = outline;
    const above = (other: Plane, bias = 0): Plane => [other[0] - plane[0], other[1] - plane[1], other[2] - plane[2] + bias];
    const base = planes
      .filter((other) => other !== plane)
      .reduce((polygon, other) => clip(polygon, ...above(other)), [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] as Polygon);

    const visible = blocks.reduce((pieces, block, index) => {
      if (index === own) return pieces;
      // Ustma-ust tushgan ikki teng tekislikdan bittasi qolsin
      const bias = index < own ? 1e-7 : -1e-7;
      const hidden = [...insideOf(block.outline), ...block.planes.map((other) => above(other, bias))];
      return pieces.flatMap((piece) => {
        let rest = piece;
        return hidden.flatMap(([a, b, c]) => {
          const outside = clip(rest, -a, -b, -c - 1e-9);
          rest = clip(rest, a, b, c);
          return areaOf(outside) > 1e-6 ? [outside] : [];
        });
      });
    }, [base]);
    return visible.filter((polygon) => areaOf(polygon) > 1e-5).map((polygon) => ({ polygon, plane }));
  }));
}

const heightOn = ([a, b, c]: Plane, x: number, y: number) => a * x + b * y + c;

/** Berilgan nuqtadagi eng yuqori tom tekisligi */
function surfaceAt(blocks: Block[], x: number, y: number) {
  let top: { height: number; plane: Plane } | null = null;
  for (const { outline: [x0, y0, x1, y1], planes } of blocks) {
    if (x < x0 - 1e-7 || x > x1 + 1e-7 || y < y0 - 1e-7 || y > y1 + 1e-7) continue;
    const plane = planes.reduce((lowest, other) => (heightOn(other, x, y) < heightOn(lowest, x, y) ? other : lowest));
    const height = heightOn(plane, x, y);
    if (!top || height > top.height) top = { height, plane };
  }
  return top;
}

const PROBE = 1e-3;

/** Qirraning ikki tomonidagi tekisliklarga qarab turi aniqlanadi */
function kindOf(blocks: Block[], steepest: number, plane: Plane, a: Point, b: Point): EdgeKind | null {
  const [mx, my] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [nx, ny] = [(-(b[1] - a[1]) / length) * PROBE, ((b[0] - a[0]) / length) * PROBE];
  const left = surfaceAt(blocks, mx + nx, my + ny);
  const right = surfaceAt(blocks, mx - nx, my - ny);
  const middle = heightOn(plane, mx, my);
  const isLevel = Math.abs(heightOn(plane, ...a) - heightOn(plane, ...b)) < 1e-5;

  if (!left && !right) return null;
  if (!left || !right) return middle < 1e-4 ? "eave" : isLevel ? "top" : "verge";
  const bend = middle - (left.height + right.height) / 2;
  if (Math.abs(bend) < PROBE * 0.03 || Math.abs(left.height - right.height) > PROBE * steepest * 2.5) return null;
  if (bend < 0) return "valley";
  const [p, q] = [left.plane, right.plane];
  const sameWay = Math.abs(p[0] * q[1] - p[1] * q[0]) < 1e-6 && p[0] * q[0] + p[1] * q[1] > 0;
  return sameWay ? "break" : isLevel ? "ridge" : "hip";
}

function edgesOf(faces: RoofFace[], blocks: Block[]): RoofEdge[] {
  const corners = faces.flatMap(({ polygon }) => polygon);
  const steepest = Math.max(...faces.map(({ plane }) => Math.hypot(plane[0], plane[1])));
  const seen = new Set<string>();
  return faces.flatMap(({ polygon, plane }) => polygon.flatMap((p, index) => {
    const q = polygon[(index + 1) % polygon.length];
    const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
    const length = Math.hypot(dx, dy);
    if (length < 1e-4) return [];
    // Boshqa bo'laklarning burchagi shu qirraga tushsa, qirra o'sha joyda bo'linadi
    const cuts = corners
      .filter(([x, y]) => Math.abs((x - p[0]) * dy - (y - p[1]) * dx) / length < 1e-5)
      .map(([x, y]) => ((x - p[0]) * dx + (y - p[1]) * dy) / length ** 2)
      .filter((t) => t > 1e-4 && t < 1 - 1e-4);
    const stops = [0, ...cuts.sort((s, t) => s - t), 1];

    return stops.slice(1).flatMap((stop, step): RoofEdge[] => {
      const at = (t: number): Point => [p[0] + dx * t, p[1] + dy * t];
      const [a, b] = [at(stops[step]), at(stop)];
      const key = `${((a[0] + b[0]) / 2).toFixed(3)},${((a[1] + b[1]) / 2).toFixed(3)}`;
      if (length * (stop - stops[step]) < 2e-3 || seen.has(key)) return [];
      seen.add(key);
      const kind = kindOf(blocks, steepest, plane, a, b);
      return kind ? [{ kind, a: [a[0], heightOn(plane, ...a), a[1]], b: [b[0], heightOn(plane, ...b), b[1]] }] : [];
    });
  }));
}

/** To'g'ri burchakli reja ustidagi tom. `gables`: qiyalik tushmaydigan devorlar raqami. */
export function buildRoof(plan: Polygon, gables: number[], options: RoofOptions): Roof {
  const blocks = blocksOf(plan, gables, options);
  const faces = facesOf(blocks);
  return {
    faces,
    edges: edgesOf(faces, blocks),
    area: faces.reduce((sum, { polygon, plane }) => sum + areaOf(polygon) * Math.hypot(1, plane[0], plane[1]), 0),
    height: Math.max(0, ...faces.flatMap(({ polygon, plane }) => polygon.map((point) => heightOn(plane, ...point)))),
    drop: options.overhang * tangent(options.pitch),
    wallRise: options.overhang * lowerSlope(options),
    lowerSlope: lowerSlope(options),
    heightAt: (x, y) => surfaceAt(blocks, x, y)?.height ?? 0,
    covers: (x, y) => surfaceAt(blocks, x, y) !== null,
  };
}
