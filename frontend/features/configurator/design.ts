import { COLORS, PROFILES, type ProfileKey } from "./catalog";
import { ARCH_WIDTH, MAX_ARCHES } from "./calc/arches";
import type { SheetWidth } from "./calc/sheets";
import { isValid, type Plan } from "./plan/plan";
import { DEFAULT_ARCH, type House, type Material, PART_KEYS, type PartKey, type Settings } from "./project";
import { type ChosenTrim, TRIMS } from "./trims";

/** Tahrirlagich shu holatdan ochiladi */
export type Design = { plan: Plan; settings: Settings };

type Fields = Record<string, unknown>;
class Unreadable extends Error {}

const fail = (): never => { throw new Unreadable(); };
const fields = (value: unknown) => (typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Fields) : fail());
const list = (value: unknown, max: number) => (Array.isArray(value) && value.length <= max ? (value as unknown[]) : fail());
const flag = (value: unknown) => (typeof value === "boolean" ? value : fail());
const number = (value: unknown, min: number, max: number) =>
  typeof value === "number" && value >= min && value <= max ? value : fail();
const orNull = <T>(value: unknown, read: (value: unknown) => T) => (value === null ? null : read(value));
/** Eski so'rovlarda bu tanlov hali yo'q edi */
const orDefault = <T>(value: unknown, initial: T, read: (value: unknown) => T) => (value === undefined ? initial : read(value));
const readRal = (value: unknown) => (COLORS.find(({ ral }) => ral === value) ?? fail()).ral;
const eachPart = <T>(value: unknown, read: (value: unknown, part: PartKey) => T) => {
  const parts = fields(value);
  return Object.fromEntries(PART_KEYS.map((part) => [part, read(parts[part], part)])) as Record<PartKey, T>;
};

/** Koordinata chegarasi, metr: eng uzun devor 500 m */
const FAR = 20_000;

function readPlan(value: unknown): Plan {
  const { points, gables, shed, arches } = fields(value);
  const corners = list(points, 40).map((point): [number, number] => {
    const [x, y] = list(point, 2);
    return [number(x, -FAR, FAR), number(y, -FAR, FAR)];
  });
  const isShort = corners.every(([x, y], index) => {
    const [nextX, nextY] = corners[(index + 1) % corners.length];
    return Math.abs(nextX - x) + Math.abs(nextY - y) <= 500;
  });
  if (!isValid(corners) || !isShort) fail();
  const readWall = (wall: unknown) => number(wall, 0, corners.length - 1);
  return {
    points: corners, closed: true, gables: list(gables, corners.length).map(readWall), shed: flag(shed),
    arches: orDefault(arches, [], (spots) => list(spots, MAX_ARCHES).map((spot) => {
      const { wall, along } = fields(spot);
      return { wall: readWall(wall), along: number(along, 0, 500) };
    })),
  };
}

function readSheet(value: unknown): SheetWidth {
  const sheet = fields(value);
  const full = number(sheet.full, 0.3, 1.6);
  return { full, working: number(sheet.working, 0.3, full) };
}

function readHouse(value: unknown): House {
  const house = fields(value);
  const mansard = fields(house.mansard);
  const fence = fields(house.fence);
  return {
    pitch: number(house.pitch, 10, 45),
    overhang: number(house.overhang, 0, 1.2),
    wallHeight: number(house.wallHeight, 2, 8),
    mansard: { enabled: flag(mansard.enabled), height: number(mansard.height, 0.3, 10), pitch: number(mansard.pitch, 45, 80), arch: orDefault(mansard.arch, DEFAULT_ARCH, (arch) => number(arch, ARCH_WIDTH.min, ARCH_WIDTH.max)) },
    sheets: eachPart(house.sheets, readSheet),
    maxLength: number(house.maxLength, 2, 12),
    cladWalls: flag(house.cladWalls),
    fence: { enabled: flag(fence.enabled), length: orNull(fence.length, (length) => number(length, 1, 2000)), height: number(fence.height, 1, 4) },
  };
}

function readMaterial(value: unknown, part: PartKey): Material {
  const { ral, profile } = fields(value);
  const key = (Object.keys(PROFILES) as ProfileKey[]).find((item) => item === profile && PROFILES[item].parts.includes(part)) ?? fail();
  return { ral: readRal(ral), profile: key };
}

function readTrim(value: unknown): ChosenTrim {
  const chosen = fields(value);
  const trim = TRIMS.find(({ id }) => id === chosen.id) ?? fail();
  return {
    id: trim.id,
    length: number(chosen.length, 0.3, 12),
    overlap: number(chosen.overlap, 0, 100),
    height: number(chosen.height, 1, 100),
    metres: orNull(chosen.metres, (metres) => number(metres, 0, 5000)),
    depth: orNull(chosen.depth, (depth) => number(depth, 0, 150)),
    ral: orDefault(chosen.ral, null, (ral) => orNull(ral, readRal)),
  };
}

/**
 * So'rov bilan kelgan `context` dan uyni qayta tiklaydi (`toContext` ning teskarisi). So'rovni saytdan istalgan odam
 * yuboradi, shuning uchun har qiymat tahrirlagichdagi chegaralar bilan tekshiriladi. Eski yoki buzuq so'rovda null.
 */
export function readDesign(context: Fields): Design | null {
  try {
    return {
      plan: readPlan(context.plan),
      settings: {
        house: readHouse(context.house),
        materials: eachPart(context.materials, readMaterial),
        trims: list(context.trims, TRIMS.length).map(readTrim),
        byTotalLength: flag(context.byTotalLength),
      },
    };
  } catch (error) {
    if (error instanceof Unreadable) return null;
    throw error;
  }
}
