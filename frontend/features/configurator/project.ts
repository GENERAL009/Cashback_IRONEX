import { formatDecimal } from "@/lib/format";
import { type Arch, placeArches } from "./calc/arches";
import { areaOf } from "./calc/polygon";
import { eavesLength, pipeCount } from "./calc/pipes";
import { buildRoof, type Roof } from "./calc/roof";
import { countByArea, coverSurface, cutList, type Panel, runningMetres, type Sheet, type SheetSize, type SheetWidth, slopesOf } from "./calc/sheets";
import { type CountedTrim, countTrim } from "./calc/trims";
import { claddingOf, fenceLines, fenceSurface, lineLength, type Opening, openingsOf, type Wall, wallsOf } from "./calc/walls";
import { EXTRAS, type ExtraKey, PIECE, PIPE_PIECE, PROFILES, type ProfileKey, type Ral } from "./catalog";
import type { Plan } from "./plan/plan";
import { type ChosenTrim, trimAt, trimName, trimOf } from "./trims";

export type PartKey = "roof" | "walls" | "fence";
export const PARTS: Record<PartKey, string> = { roof: "Tom", walls: "Devor", fence: "Panjara" };
export const PART_KEYS = Object.keys(PARTS) as PartKey[];

/** Uyning shakli va list o'lchami: 3D model faqat shunga qarab quriladi. Uzunliklar metrda, qiyaliklar gradusda. */
export type House = {
  pitch: number;
  overhang: number;
  wallHeight: number;
  /** `arch`: arkalardagi deraza eni */
  mansard: { enabled: boolean; height: number; pitch: number; arch: number };
  /** List eni har qismda o'z gofrasiga qarab */
  sheets: Record<PartKey, SheetWidth>;
  /** Listning eng katta uzunligi */
  maxLength: number;
  /** Devor ham list bilan yopiladi. Aks holda suvoq. */
  cladWalls: boolean;
  /** `length` null: hovli chegarasi bo'yicha */
  fence: { enabled: boolean; length: number | null; height: number };
};

export type Material = { ral: Ral; profile: ProfileKey };

export type Settings = {
  house: House;
  materials: Record<PartKey, Material>;
  trims: ChosenTrim[];
  /** Qoldiqlar keyingi tomonda ishlatiladi */
  byTotalLength: boolean;
};

const material = (ral: Ral): Material => ({ ral, profile: "ns17" });

export const DEFAULT_ARCH = 1.2;

export const DEFAULT_SETTINGS: Settings = {
  house: {
    pitch: 27,
    overhang: 0.4,
    wallHeight: 3,
    mansard: { enabled: false, height: 2.5, pitch: 65, arch: DEFAULT_ARCH },
    sheets: { roof: PROFILES.ns17.sheet, walls: PROFILES.ns17.sheet, fence: PROFILES.ns17.sheet },
    maxLength: 6,
    cladWalls: false,
    fence: { enabled: false, length: null, height: 2 },
  },
  materials: { roof: material("RAL 3005"), walls: material("RAL 1014"), fence: material("RAL 7024") },
  trims: [],
  byTotalLength: false,
};

export type Model = {
  roof: Roof;
  walls: Wall[];
  openings: Opening[];
  arches: Arch[];
  /** Har bir qismning list bilan yopilgan yuzalari. Hisobga kirmagan qismda bo'sh. */
  panels: Record<PartKey, Panel[]>;
  /** 3D dagi tom har doim haqiqiy o'lchamda, hisob esa oddiy tomda uy enidan olinadi */
  drawnRoof: Panel[];
  /** Panjara hovli chegarasida: o'lcham qo'lda yozilsa ham 3D da shu ko'rinadi */
  yardFence: Panel[];
};

/** Oddiy tomda list uzunligi uy enidan olinadi (eni / 2). Mansardning pastki qismi deyarli tik: uni bunday hisoblab bo'lmaydi. */
export const countsByPlan = ({ mansard }: House) => !mansard.enabled;

export const sheetSize = ({ sheets, maxLength }: House, part: PartKey): SheetSize => ({ ...sheets[part], maxLength });

export function buildModel(plan: Plan, house: House): Model {
  const { pitch, overhang, wallHeight, mansard, cladWalls, fence } = house;
  const [roofSheet, wallSheet, fenceSheet] = [sheetSize(house, "roof"), sheetSize(house, "walls"), sheetSize(house, "fence")];
  const shape = { pitch, overhang, shed: plan.shed, mansard: mansard.enabled ? mansard : null };
  const roof = buildRoof(plan.points, plan.gables, shape);
  const drawnRoof = slopesOf(roof.faces).map((slope) => coverSurface(slope, roofSheet));
  const countedSlopes = countsByPlan(house)
    ? slopesOf(buildRoof(plan.points, plan.gables, { ...shape, overhang: 0 }).faces, true)
    : drawnRoof.map(({ surface }) => surface);
  const walls = wallsOf(plan.points, roof);
  const yardFence = fence.enabled ? fenceLines(plan.points).map((line) => coverSurface(fenceSurface(line, fence.height), fenceSheet)) : [];
  const straight = fence.length === null ? null : fenceSurface({ a: [0, 0], b: [fence.length, 0], outward: [0, 1] }, fence.height);
  return {
    roof, walls, drawnRoof, yardFence,
    openings: openingsOf(walls, wallHeight),
    arches: placeArches(plan.arches, roof, walls, house),
    panels: {
      roof: countedSlopes.map((slope) => countByArea(slope, roofSheet)),
      walls: cladWalls ? walls.map((wall) => coverSurface(claddingOf(wall, roof, wallHeight), wallSheet)) : [],
      fence: fence.enabled && straight ? [coverSurface(straight, fenceSheet)] : yardFence,
    },
  };
}

export const sheetsOf = (panels: Panel[]): Sheet[] => panels.flatMap(({ sheets }) => sheets);
export const cutsOf = (panels: Panel[]) => cutList(sheetsOf(panels));
export const autoFenceLength = (plan: Plan) => fenceLines(plan.points).reduce((sum, line) => sum + lineLength(line), 0);

export type EstimateRow = { key: PartKey | ExtraKey | "arch" | ChosenTrim["id"]; name: string; quantity: number; unit: "p. m" | "dona" };

export type Estimate = {
  rows: EstimateRow[];
  trims: CountedTrim[];
  /** Ma'lumot uchun, metr: ro'yxatga kirmaydi */
  rafters: number;
  lath: number;
};

export function estimate(model: Model, settings: Settings): Estimate {
  const { roof, panels, arches } = model;
  const { materials, byTotalLength, house: { mansard } } = settings;
  // Mansard tepasidagi karniz oddiy tomda hisobga kirmaydi, lekin mansardga qaytilsa joyida turadi
  const trims = settings.trims.filter(({ id }) => mansard.enabled || trimOf(id).place !== "break").map((chosen) => countTrim(chosen, { edges: roof.edges, byTotalLength }));

  const covered = Object.values(panels).flat().flatMap(({ surface }) => surface.polygons).reduce((sum, polygon) => sum + areaOf(polygon), 0);
  const quantities: Record<ExtraKey, number> = {
    gutter: Math.ceil(eavesLength(roof) / PIECE - 1e-6),
    pipe: pipeCount(roof) * Math.ceil(settings.house.wallHeight / PIPE_PIECE - 1e-6),
    // 1 m² ga 7 ta
    screw: Math.ceil(covered * 7),
  };

  const rows: EstimateRow[] = [
    ...PART_KEYS.filter((part) => panels[part].length > 0).map((part) => ({
      key: part,
      name: `${PROFILES[materials[part].profile].product}, ${PARTS[part].toLowerCase()}`,
      quantity: runningMetres(sheetsOf(panels[part])), unit: "p. m" as const,
    })),
    // Tanlangan "Luks tarnov" oddiy tarnov o'rniga turadi
    ...(Object.keys(EXTRAS) as ExtraKey[]).filter((key) => key !== "gutter" || !trimAt(settings.trims, "gutter")).map((key) => ({ key, name: EXTRAS[key].name, quantity: quantities[key], unit: "dona" as const })),
    // Rejada joyi bo'lmagan detal (to'rtburchak uyda endova) ro'yxatda turmaydi
    ...trims.filter(({ count }) => count > 0).map(({ trim, chosen, count }) => ({ key: trim.id, name: chosen.ral ? `${trimName(chosen)}, ${chosen.ral}` : trimName(chosen), quantity: count, unit: "dona" as const })),
    ...(arches.length > 0 ? [{ key: "arch", name: `Mansard arkasi, eni ${formatDecimal(arches[0].width)} m`, quantity: arches.length, unit: "dona" as const }] : []),
  ];
  return {
    rows, trims,
    // Stropila har 60 sm, reyka har 35 sm da
    rafters: roof.area / 0.6,
    lath: roof.area / 0.35,
  };
}
