import { areaOf } from "./calc/polygon";
import { buildRoof, type Roof } from "./calc/roof";
import { coverSurface, cutList, type Panel, runningMetres, type Sheet, type SheetSize, type SheetWidth, slopesOf } from "./calc/sheets";
import { type CountedTrim, countTrim, runsOf } from "./calc/trims";
import { claddingOf, fenceLines, fenceSurface, lineLength, type Opening, openingsOf, type Wall, wallsOf } from "./calc/walls";
import { EXTRAS, type ExtraKey, PROFILES, type ProfileKey, type Ral } from "./catalog";
import type { Plan } from "./plan/plan";
import type { ChosenTrim } from "./trims";

export type PartKey = "roof" | "walls" | "fence";
export const PARTS: Record<PartKey, string> = { roof: "Tom", walls: "Devor", fence: "Panjara" };
export const PART_KEYS = Object.keys(PARTS) as PartKey[];

/** Uyning shakli va list o'lchami: 3D model faqat shunga qarab quriladi. Uzunliklar metrda, qiyaliklar gradusda. */
export type House = {
  pitch: number;
  overhang: number;
  wallHeight: number;
  mansard: { enabled: boolean; height: number; pitch: number };
  /** List eni har qismda o'z gofrasiga qarab */
  sheets: Record<PartKey, SheetWidth>;
  /** Listning eng katta uzunligi */
  maxLength: number;
  /** plan: tom listining uzunligi uy enidan olinadi (eni / 2), real: qiyalik va karniz ham qo'shiladi */
  roofLength: "plan" | "real";
  /** Devor ham list bilan yopiladi. Aks holda suvoq. */
  cladWalls: boolean;
  /** `length` null: hovli chegarasi bo'yicha */
  fence: { enabled: boolean; length: number | null; height: number };
};

export type Material = { ral: Ral; profile: ProfileKey; price: number };

export type Settings = {
  house: House;
  materials: Record<PartKey, Material>;
  trims: ChosenTrim[];
  /** `count` null: rejadagi derazalar */
  windows: { count: number | null; width: number };
  /** Qoldiqlar keyingi tomonda ishlatiladi */
  byTotalLength: boolean;
  extras: Record<ExtraKey, number>;
};

const material = (ral: Ral): Material => ({ ral, profile: "mp20", price: PROFILES.mp20.price });

export const DEFAULT_SETTINGS: Settings = {
  house: {
    pitch: 27,
    overhang: 0.4,
    wallHeight: 3,
    mansard: { enabled: false, height: 2.5, pitch: 65 },
    sheets: { roof: PROFILES.mp20.sheet, walls: PROFILES.mp20.sheet, fence: PROFILES.mp20.sheet },
    maxLength: 6,
    roofLength: "plan",
    cladWalls: false,
    fence: { enabled: false, length: null, height: 2 },
  },
  materials: { roof: material("RAL 3005"), walls: material("RAL 1014"), fence: material("RAL 7024") },
  trims: [],
  windows: { count: null, width: 1.35 },
  byTotalLength: false,
  extras: { gutter: EXTRAS.gutter.price, pipe: EXTRAS.pipe.price, screw: EXTRAS.screw.price },
};

export type Model = {
  roof: Roof;
  walls: Wall[];
  openings: Opening[];
  /** Har bir qismning list bilan yopilgan yuzalari. Hisobga kirmagan qismda bo'sh. */
  panels: Record<PartKey, Panel[]>;
  /** 3D dagi tom har doim haqiqiy o'lchamda, hisob esa `roofLength` ga qarab yuradi */
  drawnRoof: Panel[];
  /** Panjara hovli chegarasida: o'lcham qo'lda yozilsa ham 3D da shu ko'rinadi */
  yardFence: Panel[];
};

/** Mansardning pastki qismi deyarli tik: uni uy enidan hisoblab bo'lmaydi */
export const countsByPlan = ({ roofLength, mansard }: House) => roofLength === "plan" && !mansard.enabled;

export const sheetSize = ({ sheets, maxLength }: House, part: PartKey): SheetSize => ({ ...sheets[part], maxLength });

export function buildModel(plan: Plan, house: House): Model {
  const { pitch, overhang, wallHeight, mansard, cladWalls, fence } = house;
  const [roofSheet, wallSheet, fenceSheet] = [sheetSize(house, "roof"), sheetSize(house, "walls"), sheetSize(house, "fence")];
  const shape = { pitch, overhang, shed: plan.shed, mansard: mansard.enabled ? mansard : null };
  const roof = buildRoof(plan.points, plan.gables, shape);
  const drawnRoof = slopesOf(roof.faces).map((slope) => coverSurface(slope, roofSheet));
  const countedRoof = countsByPlan(house)
    ? slopesOf(buildRoof(plan.points, plan.gables, { ...shape, overhang: 0 }).faces, true).map((slope) => coverSurface(slope, roofSheet))
    : drawnRoof;
  const walls = wallsOf(plan.points, roof);
  const yardFence = fence.enabled ? fenceLines(plan.points).map((line) => coverSurface(fenceSurface(line, fence.height), fenceSheet)) : [];
  const straight = fence.length === null ? null : fenceSurface({ a: [0, 0], b: [fence.length, 0], outward: [0, 1] }, fence.height);
  return {
    roof, walls, drawnRoof, yardFence,
    openings: openingsOf(walls, wallHeight),
    panels: {
      roof: countedRoof,
      walls: cladWalls ? walls.map((wall) => coverSurface(claddingOf(wall, roof, wallHeight), wallSheet)) : [],
      fence: fence.enabled && straight ? [coverSurface(straight, fenceSheet)] : yardFence,
    },
  };
}

export const sheetsOf = (panels: Panel[]): Sheet[] => panels.flatMap(({ sheets }) => sheets);
export const cutsOf = (panels: Panel[]) => cutList(sheetsOf(panels));
export const autoFenceLength = (plan: Plan) => fenceLines(plan.points).reduce((sum, line) => sum + lineLength(line), 0);
export const windowsIn = ({ openings }: Model) => openings.filter(({ kind }) => kind === "window").length;

export type EstimateRow = { key: PartKey | ExtraKey | ChosenTrim["id"]; name: string; quantity: number; unit: "p. m" | "dona"; price: number; sum: number };

export type Estimate = {
  rows: EstimateRow[];
  trims: CountedTrim[];
  total: number;
  /** Ma'lumot uchun, metr: narxga kirmaydi */
  rafters: number;
  lath: number;
};

export function estimate(model: Model, settings: Settings): Estimate {
  const { roof, walls, openings, panels } = model;
  const { materials, extras, windows, byTotalLength } = settings;
  const trims = settings.trims.map((chosen) => countTrim(chosen, {
    edges: roof.edges, walls, openings, byTotalLength, windows: { count: windows.count ?? windowsIn(model), width: windows.width },
  }));

  const eaves = runsOf(roof.edges, "eave").reduce((sum, { length }) => sum + length, 0);
  const covered = Object.values(panels).flat().flatMap(({ surface }) => surface.polygons).reduce((sum, polygon) => sum + areaOf(polygon), 0);
  const quantities: Record<ExtraKey, number> = {
    gutter: Math.ceil(eaves / 3 - 1e-6),
    pipe: Math.max(2, Math.ceil(eaves / 10)) * Math.ceil(settings.house.wallHeight / 3 - 1e-6),
    // 1 m² ga 7 ta
    screw: Math.ceil(covered * 7),
  };

  const row = (item: Omit<EstimateRow, "sum">): EstimateRow => ({ ...item, sum: Math.round(item.quantity * item.price) });
  const rows = [
    ...PART_KEYS.filter((part) => panels[part].length > 0).map((part) => row({
      key: part,
      name: `${PROFILES[materials[part].profile].product}, ${PARTS[part].toLowerCase()}`,
      quantity: runningMetres(sheetsOf(panels[part])), unit: "p. m", price: materials[part].price,
    })),
    ...(Object.keys(EXTRAS) as ExtraKey[]).map((key) => row({ key, name: EXTRAS[key].name, quantity: quantities[key], unit: "dona", price: extras[key] })),
    // Rejada joyi bo'lmagan detal (to'rtburchak uyda endova) smetada turmaydi
    ...trims.filter(({ count }) => count > 0).map(({ trim, chosen, count }) => row({ key: trim.id, name: trim.name, quantity: count, unit: "dona", price: chosen.price })),
  ];
  return {
    rows, trims,
    total: rows.reduce((sum, item) => sum + item.sum, 0),
    // Stropila har 60 sm, reyka har 35 sm da
    rafters: roof.area / 0.6,
    lath: roof.area / 0.35,
  };
}
