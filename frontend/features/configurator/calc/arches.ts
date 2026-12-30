import type { House } from "../project";
import type { Roof } from "./roof";
import { pointOnWall, type Wall } from "./walls";

/** Mansarddagi arka (yarim dumaloq tomli deraza) joyi: devor raqami va uning boshidan masofa, metr */
export type ArchSpot = { wall: number; along: number };

/** Uyda turgan arka. Balandliklar tom chetidan, metr. */
export type Arch = ArchSpot & {
  /** `Plan.arches` dagi raqami */
  spot: number;
  /** Deraza eni, nalichniksiz */
  width: number;
  /** Tagidan tepasigacha */
  height: number;
  /** Tagi */
  base: number;
  /** Old yuzasi devordan shuncha ichkarida */
  inset: number;
  /** Pastki qiyalik tikligi: 1 m ichkariga shuncha metr ko'tariladi */
  steepness: number;
};

export const MAX_ARCHES = 20;
/** Deraza eni chegarasi, metr */
export const ARCH_WIDTH = { min: 0.6, max: 2 };
/** Deraza atrofidagi nalichnik eni */
export const ARCH_CASING = 0.1;
/** Arka tepasidan mansard sinishigacha: u yerda karniz turishi mumkin */
const HEADROOM = 0.45;
/** Qo'shni arkalar yoki qiyalik chetigacha bo'sh joy */
const GAP = 0.15;
const STEP = 0.05;

/** Mansardga sig'adigan arka o'lchami. Mansard past bo'lsa, arka kichrayadi, juda past bo'lsa null. */
function sizeOf({ wallRise, lowerSlope: steepness }: Roof, mansard: House["mansard"]) {
  const room = mansard.height - HEADROOM;
  if (room < 0.7) return null;
  const width = Math.min(mansard.arch, room / 0.95);
  const height = Math.min(room, width * 1.45 + ARCH_CASING);
  const lift = (room - height) * 0.35;
  return { width, height, base: wallRise + lift, inset: lift / steepness, steepness };
}

/** Arkalarni qiyalikka joylaydi: sig'magan joydan eng yaqin bo'sh joyga suriladi, joy bo'lmasa tushib qoladi */
export function placeArches(spots: ArchSpot[], roof: Roof, walls: Wall[], { mansard }: House): Arch[] {
  const size = mansard.enabled && spots.length > 0 ? sizeOf(roof, mansard) : null;
  if (!size) return [];
  const { width, height, base, inset, steepness } = size;
  const half = width / 2 + ARCH_CASING;

  /** Arka egallaydigan joyda tom shu devorning pastki qiyaligimi */
  const isClear = (wall: Wall, along: number) => [[-half - GAP, 0], [half + GAP, 0], [-half, height - half], [half, height - half], [0, height]].every(([side, up]) => {
    const [x, , y] = pointOnWall(wall, along + side, 0, -inset - up / steepness);
    return Math.abs(roof.heightAt(x, y) - base - up) < 0.01;
  });

  const placed: Arch[] = [];
  spots.forEach(({ wall: index, along }, spot) => {
    const wall = walls[index];
    if (!wall?.hasEave) return;
    const taken = placed.filter((other) => other.wall === index);
    const free = Array.from({ length: Math.floor(wall.length / STEP) + 1 }, (_, step) => step * STEP)
      .filter((at) => taken.every((other) => Math.abs(other.along - at) > 2 * half + GAP) && isClear(wall, at));
    if (free.length === 0) return;
    const nearest = free.reduce((best, at) => (Math.abs(at - along) < Math.abs(best - along) ? at : best));
    placed.push({ spot, wall: index, along: Math.round(nearest * 100) / 100, width, height, base, inset, steepness });
  });
  return placed;
}

/** Yangi arka uchun joy: devordagi eng keng bo'sh oraliqning o'rtasi */
export function freeSpot(length: number, taken: number[]) {
  const stops = [0, ...taken.toSorted((p, q) => p - q), length];
  const gaps = stops.slice(1).map((stop, index) => ({ middle: (stops[index] + stop) / 2, size: stop - stops[index] }));
  const { middle } = gaps.reduce((best, gap) => (gap.size > best.size + 0.01 ? gap : best));
  return Math.round(middle * 100) / 100;
}
