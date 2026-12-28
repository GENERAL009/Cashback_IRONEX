"use client";

import { useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo } from "react";
import { BackSide, CylinderGeometry } from "three";
import { joinRanges, type Polygon, rangeOf, sliceAt } from "../calc/polygon";
import type { Vector } from "../calc/roof";
import type { Panel, Surface } from "../calc/sheets";
import { colorOf } from "../catalog";
import type { Material } from "../project";
import { shade } from "../shade";
import { type Beam, Beams, Instances } from "./instances";
import { flatGeometry, screwMatrices, seamsGeometry, sheetsGeometry } from "./geometry";
import { Matte, SheetMetal, WOOD } from "./materials";
import { planks } from "./textures";
import { useDisposable } from "./use-disposable";

type SheetsProps = {
  panels: Panel[];
  material: Material;
  working: number;
  /** Orqasi ham ko'rinadi: panjara yoki hali yopib bo'linmagan tom */
  isOpen?: boolean;
  /** Hozircha nechtasi terilgan, null bo'lsa hammasi */
  laid?: number | null;
};

/** Samorez kallagi, tagida shaybasi */
const SCREW = new CylinderGeometry(0.009, 0.013, 0.012, 6).rotateX(Math.PI / 2);

/** Profil listlari */
export function Sheets({ panels, material, working, isOpen = false, laid = null }: SheetsProps) {
  const { geometry, ends } = useMemo(() => sheetsGeometry(panels, material.profile, working), [panels, material.profile, working]);
  const seams = useDisposable(() => seamsGeometry(panels), [panels]);
  useDisposable(() => geometry, [geometry]);
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    geometry.setDrawRange(0, laid === null ? Infinity : (ends[laid - 1] ?? 0));
    invalidate();
  }, [geometry, ends, laid, invalidate]);
  const screws = useMemo(() => screwMatrices(panels, material.profile, working), [panels, material.profile, working]);
  const { hex } = colorOf(material.ral);

  return (
    <>
      <mesh geometry={geometry} castShadow receiveShadow><SheetMetal color={hex} isOpen={isOpen} /></mesh>
      {laid === null && <lineSegments geometry={seams}><lineBasicMaterial color={shade(hex, -0.6)} transparent opacity={0.3} /></lineSegments>}
      {laid === null && <Instances matrices={screws}><primitive object={SCREW} attach="geometry" /><meshStandardMaterial color={shade(hex, 0.12)} metalness={0.4} roughness={0.4} /></Instances>}
    </>
  );
}

/** List ostidagi yog'och qoplama. Faqat pastdan ko'rinadi: uzoqdan qaraganda list ustiga chiqib qolmaydi. */
export function Underlay({ surfaces }: { surfaces: Surface[] }) {
  const geometry = useDisposable(() => flatGeometry(surfaces, -0.05), [surfaces]);
  const boards = useDisposable(planks, []);
  return <mesh geometry={geometry} receiveShadow><meshStandardMaterial map={boards} roughness={0.85} side={BackSide} /></mesh>;
}

const normalOf = ({ u, v }: Surface): Vector => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];

/** Qiyalik bo'ylab taxminan har `step` metrda bitta brus */
function membersOf(surface: Surface, axis: 0 | 1, step: number, lift: number): Beam[] {
  const { origin, u, v, polygons } = surface;
  const normal = normalOf(surface);
  const point = (x: number, y: number) => origin.map((value, i) => value + u[i] * x + v[i] * y + normal[i] * lift) as Vector;
  const [from, to] = rangeOf(polygons.flat(), axis);
  const count = Math.max(1, Math.round((to - from - 0.1) / step));

  return Array.from({ length: count + 1 }, (_, index) => from + 0.05 + ((to - from - 0.1) * index) / count).flatMap((at) => {
    const spans = polygons.map((polygon: Polygon) => sliceAt(polygon, axis, at)).filter((span) => span !== null);
    return joinRanges(spans, 0.02)
      .filter(([low, high]) => high - low > 0.1)
      .map(([low, high]) => (axis === 0 ? { a: point(at, low), b: point(at, high), up: normal } : { a: point(low, at), b: point(high, at), up: normal }));
  });
}

/** Stropila va reyka */
export function RoofFrame({ surfaces }: { surfaces: Surface[] }) {
  const rafters = useMemo(() => surfaces.flatMap((surface) => membersOf(surface, 0, 0.7, -0.12)), [surfaces]);
  const battens = useMemo(() => surfaces.flatMap((surface) => membersOf(surface, 1, 0.42, -0.025)), [surfaces]);
  return (
    <>
      <Beams beams={rafters} width={0.06} height={0.16}><Matte color={WOOD} /></Beams>
      <Beams beams={battens} width={0.09} height={0.03}><Matte color={shade(WOOD, 0.15)} /></Beams>
    </>
  );
}
