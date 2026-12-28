"use client";

import { useMemo } from "react";
import { Matrix4, Vector3 } from "three";
import { type Opening, pointOnWall, type Wall } from "../calc/walls";
import { shade } from "../shade";
import { Instances } from "./instances";
import { CASING, DOOR, FRAME, STEEL, STONE } from "./materials";
import { windowView } from "./textures";
import { useDisposable } from "./use-disposable";

const WINDOW = { width: 1.35, height: 1.3 };
const DOOR_SIZE = { width: 1.1, height: 2 };
/** Eshik sokol tokchasidan oldinga chiqib turadi, orqasi to'ldirilgan */
const DOOR_OUT = 0.05;

/** Quti: markazi `along`, `up` da, `out` dan `out + depth` gacha devordan chiqib turadi */
type Box = { along: number; up: number; out: number; width: number; height: number; depth: number };

function boxOn(wall: Wall, { along, up, out, width, height, depth }: Box) {
  const [side, outward] = [new Vector3(wall.outward[1], 0, -wall.outward[0]), new Vector3(wall.outward[0], 0, wall.outward[1])];
  return new Matrix4()
    .makeBasis(side, new Vector3(0, 1, 0), outward)
    .scale(new Vector3(width, height, depth))
    .setPosition(...pointOnWall(wall, along, up, out + depth / 2));
}

/** To'rt bo'lakdan yig'ilgan ramka. `width`, `height`: tashqi o'lchami. */
function frame(width: number, height: number, bar: number, out: number, depth: number, along = 0, up = 0): Box[] {
  const [x, y] = [(width - bar) / 2, (height - bar) / 2];
  return [
    { along: along - x, up, out, width: bar, height, depth }, { along: along + x, up, out, width: bar, height, depth },
    { along, up: up + y, out, width: width - 2 * bar, height: bar, depth }, { along, up: up - y, out, width: width - 2 * bar, height: bar, depth },
  ];
}

type Parts = Record<"casing" | "frame" | "glass" | "sill" | "leaf" | "steel" | "stone", Box[]>;

/** Deraza: nalichnik, rom, ikki tavaqa, oyna, tokcha va dasta */
const windowParts = (): Partial<Parts> => {
  const { width, height } = WINDOW;
  const sash = width / 2 - 0.045;
  const middle = sash / 2 + 0.003;
  return {
    casing: [...frame(width + 0.24, height + 0.24, 0.12, 0, 0.055), { along: 0, up: height / 2 + 0.145, out: 0, width: width + 0.34, height: 0.05, depth: 0.09 }],
    frame: [...frame(width, height, 0.05, 0, 0.04), ...[-middle, middle].flatMap((along) => frame(sash, height - 0.08, 0.055, 0.005, 0.045, along))],
    glass: [-middle, middle].map((along) => ({ along, up: 0, out: 0, width: sash - 0.1, height: height - 0.18, depth: 0.018 })),
    sill: [
      { along: 0, up: -height / 2 - 0.02, out: 0, width: width + 0.3, height: 0.025, depth: 0.14 },
      { along: 0, up: -height / 2 - 0.045, out: 0.13, width: width + 0.3, height: 0.05, depth: 0.012 },
    ],
    steel: [{ along: 0.05, up: -0.02, out: 0.05, width: 0.022, height: 0.13, depth: 0.03 }],
  };
};

/** Eshik: nalichnik, rom, kesma naqshli tavaqa, dasta, oshiq-moshiq va ikki zina */
const doorParts = (): Partial<Parts> => {
  const { width, height } = DOOR_SIZE;
  const panels = [{ up: 0.62, size: 0.62 }, { up: -0.03, size: 0.42 }, { up: -0.62, size: 0.5 }];
  return {
    casing: [
      { along: 0, up: 0.08, out: -DOOR_OUT, width: width + 0.33, height: height + 0.16, depth: DOOR_OUT },
      ...[-1, 1].map((side) => ({ along: side * (width / 2 + 0.11), up: 0, out: 0, width: 0.12, height: height + 0.1, depth: 0.06 })),
      { along: 0, up: height / 2 + 0.11, out: 0, width: width + 0.34, height: 0.14, depth: 0.075 },
      { along: 0, up: height / 2 + 0.2, out: 0, width: width + 0.42, height: 0.045, depth: 0.12 },
    ],
    leaf: [
      { along: 0, up: 0, out: 0, width, height, depth: 0.035 },
      ...frame(width + 0.08, height + 0.08, 0.06, 0, 0.055),
      ...panels.flatMap(({ up, size }) => [...frame(width - 0.24, size, 0.035, 0.03, 0.022, 0, up), { along: 0, up, out: 0.03, width: width - 0.42, height: size - 0.18, depth: 0.016 }]),
    ],
    steel: [
      { along: 0.45, up: -0.06, out: 0.035, width: 0.05, height: 0.24, depth: 0.012 },
      { along: 0.45, up: 0, out: 0.045, width: 0.022, height: 0.022, depth: 0.045 },
      { along: 0.395, up: 0, out: 0.08, width: 0.13, height: 0.024, depth: 0.018 },
      ...[-0.75, 0.75].map((up) => ({ along: -width / 2 - 0.005, up, out: 0.03, width: 0.025, height: 0.12, depth: 0.035 })),
    ],
  };
};

/** Zinalar yerdan boshlanadi, eshik balandligiga bog'liq emas */
const STEPS: Box[] = [
  { along: 0, up: 0.07, out: 0, width: 2.3, height: 0.14, depth: 1.5 },
  { along: 0, up: 0.19, out: 0, width: 1.9, height: 0.12, depth: 1.15 },
  { along: 0, up: 0.262, out: 0, width: 1.96, height: 0.035, depth: 1.2 },
  { along: 0, up: 0.142, out: 0, width: 2.36, height: 0.035, depth: 1.55 },
];

/** Deraza va eshiklar. `depth`: list bilan yopilgan devorda ular shuncha oldinga chiqadi. */
export function Openings({ walls, openings, depth, hex }: { walls: Wall[]; openings: Opening[]; depth: number; hex: string }) {
  const view = useDisposable(windowView, []);
  const parts = useMemo(() => {
    const kinds = { window: windowParts(), door: doorParts() };
    const of = (part: keyof Parts) => openings.flatMap(({ wall, kind, along, center }) => {
      const middle = kind === "door" ? 0.28 + DOOR_SIZE.height / 2 : center;
      return (kinds[kind][part] ?? []).map((box) => boxOn(walls[wall], { ...box, along: along + box.along, up: middle + box.up, out: depth + box.out + (kind === "door" ? DOOR_OUT : 0) }));
    });
    return {
      casing: of("casing"), frame: of("frame"), glass: of("glass"), sill: of("sill"), leaf: of("leaf"), steel: of("steel"),
      stone: openings.filter(({ kind }) => kind === "door").flatMap(({ wall, along }) => STEPS.map((box) => boxOn(walls[wall], { ...box, along: along + box.along }))),
    };
  }, [walls, openings, depth]);

  return (
    <>
      <Instances matrices={parts.casing}><boxGeometry /><meshStandardMaterial color={CASING} roughness={0.85} /></Instances>
      <Instances matrices={parts.frame}><boxGeometry /><meshStandardMaterial color={FRAME} roughness={0.4} /></Instances>
      <Instances matrices={parts.glass}><boxGeometry /><meshStandardMaterial map={view} metalness={0.35} roughness={0.06} envMapIntensity={1.6} /></Instances>
      <Instances matrices={parts.sill}><boxGeometry /><meshStandardMaterial color={shade(hex, 0.02)} metalness={0.25} roughness={0.45} /></Instances>
      <Instances matrices={parts.leaf}><boxGeometry /><meshStandardMaterial color={DOOR} roughness={0.5} /></Instances>
      <Instances matrices={parts.steel}><boxGeometry /><meshStandardMaterial color={STEEL} metalness={0.9} roughness={0.3} /></Instances>
      <Instances matrices={parts.stone}><boxGeometry /><meshStandardMaterial color={STONE} roughness={0.9} /></Instances>
    </>
  );
}
