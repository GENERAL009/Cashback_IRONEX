import { areaOf, clip, joinRanges, type Polygon, rangeOf } from "./polygon";
import type { RoofFace, Vector } from "./roof";

/** 1,25 m li tekis rulon gofrlangach 1,15 m bo'ladi. Qo'shni list ustiga mingani uchun u 1,07 m joyni yopadi. */
export const SHEET = { full: 1.15, working: 1.07 };
/** Bitta qiyalikda uzunasiga ulangan listlar shuncha ustma-ust tushadi */
const END_OVERLAP = 0.15;
/** Listlar shu qadam bilan kesiladi, uzunlik yuqoriga yaxlitlanadi */
const LENGTH_STEP = 0.05;
/** O'lchov xatosi: 1 sm uchun yangi list olinmaydi */
const TOLERANCE = 0.01;

export type SheetWidth = { full: number; working: number };
export type SheetSize = SheetWidth & { maxLength: number };

/** Bir tekislikdagi yuza. Ko'pburchaklar shu tekislikda, metrda: u eni bo'ylab, v pastdan yuqoriga. */
export type Surface = { origin: Vector; u: Vector; v: Vector; polygons: Polygon[] };
export type Sheet = { surface: Surface; polygons: Polygon[]; length: number };
/** Yopilgan yuza: eni bo'yicha nechta list, jami nechta bo'lak */
export type Panel = { surface: Surface; width: number; length: number; columns: number; sheets: Sheet[] };

/**
 * Enini yopadigan listlar soni. Har list ishchi enini yopadi. Oxirgisining ustiga hech narsa minmaydi,
 * shuning uchun u to'liq enini yopadi: 15 m uchun 13 × 1,07 + 1,15 = 15,06 m, ya'ni 14 ta.
 */
export function sheetCount(width: number, { full, working }: SheetWidth) {
  return Math.max(1, Math.ceil((width - (full - working) - TOLERANCE) / working));
}

export function coverSurface(surface: Surface, size: SheetSize): Panel {
  const { polygons } = surface;
  const [start, end] = rangeOf(polygons.flat(), 0);
  const [bottom, top] = rangeOf(polygons.flat(), 1);
  const columns = sheetCount(end - start, size);

  const sheets = Array.from({ length: columns }, (_, index) => {
    const left = start + index * size.working;
    const right = index === columns - 1 ? end : left + size.working;
    const strips = polygons.map((polygon) => clip(clip(polygon, 1, 0, -left), -1, 0, right)).filter((strip) => areaOf(strip) > 0.004);

    return joinRanges(strips.map((strip) => rangeOf(strip, 1)), 0.05).flatMap(([low, high]) => {
      const height = high - low;
      const pieces = height <= size.maxLength ? 1 : Math.ceil((height - END_OVERLAP) / (size.maxLength - END_OVERLAP));
      const length = Math.ceil((height + END_OVERLAP * (pieces - 1)) / pieces / LENGTH_STEP - 1e-6) * LENGTH_STEP;
      return Array.from({ length: pieces }, (_, piece): Sheet => {
        const from = low + (height * piece) / pieces;
        const to = low + (height * (piece + 1)) / pieces;
        return {
          surface,
          length: Math.round(length * 100) / 100,
          polygons: strips.map((strip) => clip(clip(strip, 0, 1, -from), 0, -1, to)).filter((strip) => areaOf(strip) > 0.001),
        };
      });
    });
  }).flat().filter(({ polygons: parts }) => parts.length > 0);

  return { surface, width: end - start, length: top - bottom, columns, sheets };
}

/** Bir tekislikdagi, lekin alohida turgan qiyaliklar alohida yopiladi (П shaklidagi uyning ikki qanoti) */
function splitByGaps(polygons: Polygon[]) {
  const groups: Polygon[][] = [];
  let end = -Infinity;
  for (const polygon of polygons.toSorted((p, q) => rangeOf(p, 0)[0] - rangeOf(q, 0)[0])) {
    const [from, to] = rangeOf(polygon, 0);
    if (from > end + 0.01) groups.push([]);
    groups.at(-1)!.push(polygon);
    end = Math.max(end, to);
  }
  return groups;
}

/** Tom qiyaliklari o'z tekisligida, haqiqiy o'lchamda. `isFlat`: tepadan qaralgandagi o'lchamda, tiklik uzaytirmaydi (faqat hisob uchun). */
export function slopesOf(faces: RoofFace[], isFlat = false): Surface[] {
  const planes = new Map<string, RoofFace[]>();
  for (const face of faces) {
    const key = face.plane.map((value) => value.toFixed(4)).join();
    planes.set(key, [...(planes.get(key) ?? []), face]);
  }
  return [...planes.values()].flatMap((group) => {
    const [a, b, c] = group[0].plane;
    const steepness = Math.hypot(a, b);
    const stretch = Math.hypot(1, steepness);
    const [upX, upY] = [a / steepness, b / steepness];
    const polygons = group.map(({ polygon }) => polygon.map(([x, y]): [number, number] => [y * upX - x * upY, (x * upX + y * upY) * (isFlat ? 1 : stretch)]));
    const plane: Omit<Surface, "polygons"> = {
      origin: [0, c, 0],
      u: [-upY, 0, upX],
      v: [upX / stretch, steepness / stretch, upY / stretch],
    };
    return splitByGaps(polygons).map((part) => ({ ...plane, polygons: part }));
  });
}

export type Cut = { length: number; count: number };

/** Kesish ro'yxati: bir xil uzunlikdagi listlar birga, uzunidan boshlab */
export function cutList(sheets: Sheet[]): Cut[] {
  const counts = new Map<number, number>();
  for (const { length } of sheets) counts.set(length, (counts.get(length) ?? 0) + 1);
  return [...counts].map(([length, count]) => ({ length, count })).sort((p, q) => q.length - p.length);
}

/** Pogon metr, 10 sm gacha aniqlikda */
export const runningMetres = (sheets: Sheet[]) => Math.round(sheets.reduce((sum, { length }) => sum + length, 0) * 10) / 10;
