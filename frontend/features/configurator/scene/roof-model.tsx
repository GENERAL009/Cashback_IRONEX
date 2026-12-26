"use client";

import { useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo } from "react";
import { BackSide } from "three";
import { joinRanges, type Polygon, rangeOf, sliceAt } from "../calc/polygon";
import type { Roof, RoofEdge, Vector } from "../calc/roof";
import type { Panel, Surface } from "../calc/sheets";
import { colorOf } from "../catalog";
import type { Material } from "../project";
import { shade } from "../shade";
import { type ChosenTrim, trimAt } from "../trims";
import { type Beam, Beams } from "./instances";
import { flatGeometry, seamsGeometry, sheetsGeometry } from "./geometry";
import { Matte, Metal, SheetMetal, WOOD } from "./materials";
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
  const { hex } = colorOf(material.ral);

  return (
    <>
      <mesh geometry={geometry} castShadow receiveShadow><SheetMetal color={hex} isOpen={isOpen} /></mesh>
      {laid === null && <lineSegments geometry={seams}><lineBasicMaterial color={shade(hex, -0.6)} transparent opacity={0.55} /></lineSegments>}
    </>
  );
}

/** List ostidagi yog'och qoplama. Faqat pastdan ko'rinadi: uzoqdan qaraganda list ustiga chiqib qolmaydi. */
export function Underlay({ surfaces }: { surfaces: Surface[] }) {
  const geometry = useDisposable(() => flatGeometry(surfaces, -0.05), [surfaces]);
  return <mesh geometry={geometry} receiveShadow><Matte color={shade(WOOD, -0.45)} side={BackSide} /></mesh>;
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

const beamsOf = (edges: RoofEdge[], kinds: RoofEdge["kind"][], lift: number): Beam[] =>
  edges.filter(({ kind }) => kinds.includes(kind)).map(({ a, b }) => ({ a: [a[0], a[1] + lift, a[2]], b: [b[0], b[1] + lift, b[2]] }));

/** Listlar ustidagi qirralar: kon'yok, qirra, endova va yon chetlar */
export function RoofEdges({ roof, hex, trims }: { roof: Roof; hex: string; trims: ChosenTrim[] }) {
  const [ridge, verge] = [trimAt(trims, "ridge"), trimAt(trims, "verge")];
  const caps = useMemo(() => beamsOf(roof.edges, ["ridge", "hip", "break"], 0.05), [roof]);
  const valleys = useMemo(() => beamsOf(roof.edges, ["valley"], 0.035), [roof]);
  const verges = useMemo(() => beamsOf(roof.edges, ["verge", "top"], -0.02), [roof]);
  return (
    <>
      <Beams beams={caps} width={ridge ? 0.24 : 0.17} round><Metal color={shade(hex, ridge ? 0.12 : 0.03)} /></Beams>
      <Beams beams={valleys} width={0.09} round><Metal color={shade(hex, -0.25)} /></Beams>
      <Beams beams={verges} width={0.05} height={verge ? 0.18 + verge.height / 100 : 0.2}><Metal color={shade(hex, verge ? 0.12 : 0)} /></Beams>
    </>
  );
}
