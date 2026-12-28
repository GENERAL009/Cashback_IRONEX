import { BufferGeometry, Float32BufferAttribute, Matrix4, ShapeUtils, Vector2, Vector3 } from "three";
import { areaOf, clip, type Point, type Polygon, rangeOf, sliceAt } from "../calc/polygon";
import type { Vector } from "../calc/roof";
import type { Panel, Surface } from "../calc/sheets";
import { PROFILES, type ProfileKey } from "../catalog";

/** `uv`: rasmdagi joyi, metrda. `light`: rang shunchaga ko'paytiriladi, chuqur joy to'qroq chiqadi. */
type Vertex = { position: Vector3; normal: Vector3; uv?: Point; light?: number };

/** Nuqtalar aylanib chiqqan tomon normalga mosmi: aks holda yuza teskari yoritiladi */
function isFacing(vertices: Vertex[]) {
  const area = new Vector3();
  vertices.forEach(({ position }, index) => area.add(position.clone().cross(vertices[(index + 1) % vertices.length].position)));
  return area.dot(vertices[0].normal) >= 0;
}

/** Qavariq ko'pburchaklarni uchburchaklarga bo'lib yig'adi */
function createMesher() {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  return {
    add(outline: Vertex[]) {
      const vertices = isFacing(outline) ? outline : outline.toReversed();
      for (let index = 1; index < vertices.length - 1; index++) {
        for (const { position, normal, uv = [0, 0], light = 1 } of [vertices[0], vertices[index], vertices[index + 1]]) {
          positions.push(position.x, position.y, position.z);
          normals.push(normal.x, normal.y, normal.z);
          uvs.push(...uv);
          colors.push(light, light, light);
        }
      }
    },
    count: () => positions.length / 3,
    build() {
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
      geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
      geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
      geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
      return geometry;
    },
  };
}

/** Yuza tekisligidan fazoga: u eni, v balandligi, z yuzadan tashqariga */
function frameOf({ origin, u, v }: Surface) {
  const [start, along, up] = [origin, u, v].map((vector) => new Vector3(...vector));
  const normal = along.clone().cross(up);
  return {
    normal,
    down: up.clone().negate(),
    at: (x: number, y: number, z: number) => start.clone().addScaledVector(along, x).addScaledVector(up, y).addScaledVector(normal, z),
    /** Qiya yuzaning normali: z eni va balandligi bo'yicha qancha o'zgarishidan */
    tilt: (slopeU: number, slopeV: number) => normal.clone().addScaledVector(along, -slopeU).addScaledVector(up, -slopeV).normalize(),
  };
}

type Shape = {
  /** Bitta listdagi to'lqinlar */
  waves: number;
  depth: number;
  /** Bitta to'lqin kesimi: [eni bo'yicha ulush, balandlik ulushi]. Ulanish to'lqin ustiga tushadi. */
  section: Polygon;
  smooth?: boolean;
  /** Cherepitsa qatori balandligi, metr */
  row?: number;
};

const WAVE: Polygon = Array.from({ length: 9 }, (_, index) => [index / 8, (1 + Math.cos((Math.PI * index) / 4)) / 2]);
const TRAPEZOID: Polygon = [[0, 1], [0.16, 1], [0.26, 0], [0.74, 0], [0.84, 1], [1, 1]];
const TILE: Shape = { waves: PROFILES.cherepitsa.waves, depth: 0.045, section: WAVE, smooth: true, row: 0.36 };

/** Past gofra uzoqdan ko'rinishi uchun haqiqiysidan sal balandroq, balandi esa ulanish chiziqlarini yopmaydigan qilib chiziladi */
function shapeOf(profile: ProfileKey): Shape {
  if (profile === "cherepitsa") return TILE;
  const { waves, height } = PROFILES[profile];
  return { waves, depth: Math.min(0.05, 0.015 + height / 1000), section: TRAPEZOID };
}
const ROW_LIFT = 0.04;

/** List yuzasi tom tekisligidan eng ko'pi shuncha ko'tariladi: ustidagi detallar shu balandlikka qo'yiladi */
export function coverHeight(profile: ProfileKey) {
  const { depth, row } = shapeOf(profile);
  return depth + (row ? ROW_LIFT : 0);
}

/** Angardek katta tomda to'lqinlar baribir ko'rinmaydi: shuncha nuqtadan oshsa, list soddaroq chiziladi va sahifa qotmaydi */
const POINT_LIMIT = 600_000;

function shapeFor(profile: ProfileKey, panels: Panel[]): Shape {
  const full = shapeOf(profile);
  const zigzag: Shape = { ...full, smooth: false, section: [[0, 1], [0.5, 0], [1, 1]] };
  const flat: Shape = { waves: 1, depth: full.depth, section: [[0, 1], [1, 1]] };
  // Har bo'lakda ikkita to'rtburchak bor: yuzasi va old qirrasi
  const pointsOf = ({ waves, section, row }: Shape) => panels.flatMap(({ sheets }) => sheets)
    .reduce((sum, { length }) => sum + 12 * waves * (section.length - 1) * (row ? length / row + 1 : 1), 0);
  return [full, zigzag].find((shape) => pointsOf(shape) < POINT_LIMIT) ?? flat;
}

/** To'lqin balandligi `u` nuqtada, metr */
function waveHeight({ depth, section }: Shape, pitch: number, u: number) {
  const share = (((u / pitch) % 1) + 1) % 1;
  const next = section.findIndex(([at]) => at >= share);
  const [toShare, toHeight] = section[Math.max(1, next)];
  const [fromShare, fromHeight] = section[Math.max(1, next) - 1];
  return depth * (fromHeight + ((toHeight - fromHeight) * (share - fromShare)) / (toShare - fromShare));
}

/**
 * Listlar bitta geometriyada, terish tartibida. `ends[i]`: i-list tugagan uch raqami,
 * shu bilan "Listlarni yopish" ularni birma-bir ko'rsatadi.
 */
export function sheetsGeometry(panels: Panel[], profile: ProfileKey, working: number) {
  const shape = shapeFor(profile, panels);
  const pitch = working / shape.waves;
  const mesher = createMesher();
  const ends: number[] = [];

  for (const { surface, sheets } of panels) {
    const { at, tilt, down } = frameOf(surface);
    const corners = surface.polygons.flat();
    const [left] = rangeOf(corners, 0);
    const [bottom] = rangeOf(corners, 1);
    const height = (u: number) => waveHeight(shape, pitch, u - left);

    /** To'lqin tagiga osmondan kam yorug'lik tushadi */
    const lightAt = (u: number) => 0.55 + (0.55 * height(u)) / shape.depth;

    /**
     * Bitta bo'lak: yuzasi va pastga qaragan old qirrasi. Qirrasiz karnizdagi to'lqinlar tagidan va cherepitsa
     * qatorlari orasidan tom ichi ko'rinib qoladi. `isEnd`: list shu yerda tugaydi, to'lqin og'zi to'liq yopiladi.
     */
    const add = (piece: Polygon, slope: number, isEnd: boolean) => {
      const { row } = shape;
      const [low] = rangeOf(piece, 1);
      const start = row ? bottom + Math.floor((low - bottom) / row + 1e-6) * row : low;
      const lift = (v: number) => (row ? ROW_LIFT * (1 - (v - start) / row) : 0);
      mesher.add(piece.map(([u, v]) => {
        const slopeU = shape.smooth ? (height(u + 0.01) - height(u - 0.01)) / 0.02 : slope;
        return { position: at(u, v, height(u) + lift(v)), normal: tilt(slopeU, row ? -ROW_LIFT / row : 0), light: lightAt(u) };
      }));

      const edge = piece.filter(([, v]) => v - low < 1e-6).map(([u]) => u);
      const [a, b] = [Math.min(...edge), Math.max(...edge)];
      const [from, to] = [(u: number) => (isEnd ? 0 : height(u)), (u: number) => height(u) + lift(low)];
      if (b - a < 1e-5 || to(a) - from(a) + to(b) - from(b) < 1e-4) return;
      mesher.add([[a, from(a)], [b, from(b)], [b, to(b)], [a, to(a)]].map(([u, z]) => ({ position: at(u, low, z), normal: down, light: 0.5 })));
    };

    for (const { polygons } of sheets) {
      for (const polygon of polygons) {
        const [from, to] = rangeOf(polygon, 0);
        const first = Math.floor((from - left) / pitch);
        const last = Math.ceil((to - left) / pitch);
        const waves = Array.from({ length: last - first }, (_, index) => shape.section.map(([share]) => left + (first + index + share) * pitch)).flat();
        const stops = [from, ...[...waves, ...polygon.map(([u]) => u)].filter((u) => u > from && u < to).sort((p, q) => p - q), to];
        for (const strip of slices(polygon, 0, stops)) {
          const [a, b] = rangeOf(strip, 0);
          const slope = (height(b - 1e-6) - height(a + 1e-6)) / (b - a);
          if (!shape.row) add(strip, slope, true);
          else {
            const [low, high] = rangeOf(strip, 1);
            const rows = Array.from({ length: Math.ceil((high - bottom) / shape.row) + 1 }, (_, index) => bottom + index * shape.row!);
            slices(strip, 1, [low, ...rows.filter((v) => v > low && v < high), high]).forEach((piece, index) => add(piece, slope, index === 0));
          }
        }
      }
      ends.push(mesher.count());
    }
  }
  return { geometry: mesher.build(), ends };
}

/** Ko'pburchakni berilgan joylardan bo'laklarga kesadi */
function slices(polygon: Polygon, axis: 0 | 1, stops: number[]) {
  const [a, b] = axis === 0 ? [1, 0] : [0, 1];
  let rest = polygon;
  return stops.slice(1).flatMap((stop, index) => {
    if (stop - stops[index] < 1e-5) return [];
    const piece = clip(rest, -a, -b, stop);
    rest = clip(rest, a, b, -stop);
    return piece.length > 2 ? [piece] : [];
  });
}

const SCREW_STEP = 0.7;
/** Bundan ko'p samorez uzoqdan baribir ko'rinmaydi */
const SCREW_LIMIT = 9000;

/** Samorezlar: har 70 sm da bir qator, to'lqin tagida, bittasi tashlab */
export function screwMatrices(panels: Panel[], profile: ProfileKey, working: number): Matrix4[] {
  const shape = shapeOf(profile);
  const pitch = working / shape.waves;
  const covered = panels.flatMap(({ surface }) => surface.polygons).reduce((sum, polygon) => sum + areaOf(polygon), 0);
  if (covered / (2 * pitch * SCREW_STEP) > SCREW_LIMIT) return [];

  return panels.flatMap(({ surface }) => {
    const { at, normal } = frameOf(surface);
    const turn = new Matrix4().lookAt(normal, new Vector3(), new Vector3(...surface.u));
    const corners = surface.polygons.flat();
    const [left, right] = rangeOf(corners, 0);
    const [bottom] = rangeOf(corners, 1);
    const columns = Array.from({ length: Math.ceil((right - left) / pitch / 2) }, (_, index) => left + (index * 2 + 0.5) * pitch);
    return columns.flatMap((u) => surface.polygons.flatMap((polygon) => {
      const [from, to] = rangeOf(polygon, 0);
      const span = u > from && u <= to ? sliceAt(polygon, 0, u) : null;
      if (!span) return [];
      const step = shape.row ? shape.row * 2 : SCREW_STEP;
      const first = Math.max(0, Math.ceil((span[0] - bottom - 0.1) / step));
      const count = Math.max(0, Math.floor((span[1] - bottom - 0.2) / step) - first + 1);
      const lift = shape.row ? ROW_LIFT * (1 - 0.1 / shape.row) : 0;
      return Array.from({ length: count }, (_, index) => turn.clone().setPosition(at(u, bottom + 0.1 + (first + index) * step, waveHeight(shape, pitch, u - left) + lift + 0.004)));
    }));
  });
}

/** Listlar orasidagi ulanish chiziqlari */
export function seamsGeometry(panels: Panel[], depth = 0.055) {
  const points = panels.flatMap(({ surface, sheets }) => {
    const { at } = frameOf(surface);
    const [left] = rangeOf(surface.polygons.flat(), 0);
    return sheets.flatMap(({ polygons }) => polygons.flatMap((polygon) => {
      const [edge] = rangeOf(polygon, 0);
      const span = edge > left + 0.01 ? sliceAt(polygon, 0, edge + 1e-3) : null;
      return span ? span.map((v) => at(edge, v, depth)) : [];
    }));
  });
  return new BufferGeometry().setFromPoints(points);
}

/** Tekis yuza: list osti qoplamasi, suvalgan devor. `offset`: yuzadan tashqariga siljish. */
export function flatGeometry(surfaces: Surface[], offset = 0) {
  const mesher = createMesher();
  for (const surface of surfaces) {
    const { at, normal } = frameOf(surface);
    for (const polygon of surface.polygons) {
      const [from, to] = rangeOf(polygon, 0);
      const stops = [...new Set(polygon.map(([u]) => u))].filter((u) => u > from && u < to).sort((p, q) => p - q);
      for (const piece of slices(polygon, 0, [from, ...stops, to])) {
        mesher.add(piece.map(([u, v]) => ({ position: at(u, v, offset), normal, uv: [u, v] })));
      }
    }
  }
  return mesher.build();
}

/**
 * Kesim shu chiziq bo'ylab tortiladi. Burchakda qo'shni tomon bilan 45° da tutashadi.
 * `skewA`, `skewB`: uchi o'qdan uzoqlashgan sari shuncha siljiydi, qirra planka karniz chizig'i bo'yicha kesiladi.
 */
export type Rail = { a: Vector; b: Vector; outward: Point; turnA: Point | null; turnB: Point | null; skewA?: number; skewB?: number };
/** Har chiziqning kesimi o'ziniki bo'lishi mumkin: kon'yok qanotlari qiyaliklarga yotadi */
export type Section<R extends Rail> = Polygon | ((rail: R) => Polygon);

const sectionOf = <R extends Rail>(section: Section<R>, rail: R) => (typeof section === "function" ? section(rail) : section);

/** Kesim nuqtasining chiziq boshi yoki oxiridagi joyi */
function railPoint({ a, b, outward, turnA, turnB, skewA = 0, skewB = 0 }: Rail, end: "a" | "b", [out, up]: Point) {
  const [[x, height, y], turn, skew] = end === "a" ? [a, turnA, skewA] : [b, turnB, skewB];
  const along = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  along.divideScalar(Math.hypot(along.x, along.z) || 1);
  return new Vector3(x + (outward[0] + (turn?.[0] ?? 0)) * out, height + up, y + (outward[1] + (turn?.[1] ?? 0)) * out)
    .addScaledVector(along, Math.abs(out) * skew);
}

/** `section` nuqtasi: [tashqariga, yuqoriga], metr. `smooth`: egri kesim silliq yoritiladi. */
export function railGeometry<R extends Rail>(rails: R[], section: Section<R>, { smooth = false, caps = false } = {}) {
  const mesher = createMesher();

  for (const rail of rails) {
    const { a, b, outward, turnA, turnB } = rail;
    const outline = sectionOf(section, rail);
    const slopes = outline.slice(1).map(([out, up], index) => {
      const [dx, dy] = [out - outline[index][0], up - outline[index][1]];
      const length = Math.hypot(dx, dy) || 1;
      return [-dy / length, dx / length];
    });
    const blend = (index: number, other: number) => {
      const [p, q] = [slopes[index], slopes[other]];
      if (!smooth || !q || p[0] * q[0] + p[1] * q[1] < 0.75) return p;
      const length = Math.hypot(p[0] + q[0], p[1] + q[1]);
      return [(p[0] + q[0]) / length, (p[1] + q[1]) / length];
    };
    const along = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const length = along.length();
    along.divideScalar(length || 1);
    // Qiya chiziqda normal kesimga emas, yuzaning o'ziga tik: chiziq va kesim yo'nalishlaridan topiladi
    const toNormal = ([out, up]: number[]) => {
      const level = new Vector3(outward[0] * out, up, outward[1] * out);
      const normal = along.clone().cross(new Vector3(outward[0] * up, -out, outward[1] * up)).normalize();
      return normal.dot(level) < 0 ? normal.negate() : normal;
    };

    let across = 0;
    slopes.forEach((_, index) => {
      const [p, q] = [outline[index], outline[index + 1]];
      const next = across + Math.hypot(q[0] - p[0], q[1] - p[1]);
      const [from, to] = [toNormal(blend(index, index - 1)), toNormal(blend(index, index + 1))];
      mesher.add([
        { position: railPoint(rail, "a", p), normal: from, uv: [0, across] },
        { position: railPoint(rail, "b", p), normal: from, uv: [length, across] },
        { position: railPoint(rail, "b", q), normal: to, uv: [length, next] },
        { position: railPoint(rail, "a", q), normal: to, uv: [0, next] },
      ]);
      across = next;
    });
    // Ochiq qolgan uchi yopiladi
    if (caps) {
      for (const [end, turn, side] of [["a", turnA, -1], ["b", turnB, 1]] as const) {
        if (turn) continue;
        const normal = new Vector3(along.x, 0, along.z).normalize().multiplyScalar(side);
        for (const triangle of ShapeUtils.triangulateShape(outline.map(([out, up]) => new Vector2(out, up)), [])) {
          mesher.add(triangle.map((index) => ({ position: railPoint(rail, end, outline[index]), normal, uv: outline[index] })));
        }
      }
    }
  }
  return mesher.build();
}

const lengthOf = ({ a, b }: Rail) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);

/** Chiziqning `from` dan `to` metrgacha bo'lagi, uchlari to'g'ri kesilgan */
function partOf<R extends Rail>(rail: R, from: number, to: number): R {
  const { a, b } = rail;
  const length = lengthOf(rail);
  const at = (distance: number) => a.map((value, axis) => value + ((b[axis] - value) * distance) / length) as Vector;
  return { ...rail, a: at(from), b: at(to), turnA: null, turnB: null, skewA: 0, skewB: 0 };
}

/** Har `step` metrda `width` kenglikdagi bo'lakcha: ulagich, ilgak. `shift`: birinchisi chiziq boshidan qancha narida. */
export function bandsOf<R extends Rail>(rails: R[], step: number, width: number, shift = step): R[] {
  return rails.flatMap((rail) => {
    const count = Math.max(0, Math.ceil((lengthOf(rail) - shift - 0.12) / step));
    return Array.from({ length: count }, (_, index) => {
      const center = shift + index * step;
      return partOf(rail, center - width / 2, center + width / 2);
    });
  });
}

/** Ochiq uchlarga qo'yiladigan yupqa qopqoqlar */
export const endsOf = <R extends Rail>(rails: R[]): R[] => rails.flatMap((rail) => {
  const length = lengthOf(rail);
  return [...(rail.turnA ? [] : [partOf(rail, 0, 0.003)]), ...(rail.turnB ? [] : [partOf(rail, length - 0.003, length)])];
});

/** Detallar tutashgan joydagi ingichka chiziqlar: har `step` metrda bitta */
export function jointsGeometry<R extends Rail>(rails: R[], section: Section<R>, step: number) {
  const points = bandsOf(rails, step, 0.002).flatMap((rail) => {
    const outline = sectionOf(section, rail).map(([out, up]) => railPoint(rail, "a", [out, up + 0.003]));
    return outline.slice(1).flatMap((point, index) => [outline[index], point]);
  });
  return new BufferGeometry().setFromPoints(points);
}
