"use client";

import { useMemo } from "react";
import type { Point, Polygon } from "../calc/polygon";
import type { EdgeKind, Roof } from "../calc/roof";
import { runsOf } from "../calc/trims";
import { PIECE, type ProfileKey } from "../catalog";
import { shade } from "../shade";
import { type ChosenTrim, trimAt } from "../trims";
import { coverHeight, jointsGeometry, type Rail, railGeometry, type Section } from "./geometry";
import { Metal } from "./materials";
import { useDisposable } from "./use-disposable";

/** Qirra bo'ylab chiziq. `plus`, `minus`: `outward` va unga teskari tomonda tom har metrda qancha ko'tariladi. */
type EdgeRail = Rail & { plus: number; minus: number };

const PROBE = 0.01;

function edgeRails(roof: Roof, kind: EdgeKind): EdgeRail[] {
  return runsOf(roof.edges, kind).map(({ a, b }) => {
    const width = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
    const side: Point = [-(b[2] - a[2]) / width, (b[0] - a[0]) / width];
    const [x, height, y] = a.map((value, axis) => (value + b[axis]) / 2);
    // Chetki qirrada tashqari tomon doim tom yo'q tomon
    const outward: Point = roof.covers(x + side[0] * PROBE, y + side[1] * PROBE) && !roof.covers(x - side[0] * PROBE, y - side[1] * PROBE) ? [-side[0], -side[1]] : side;
    const rise = (sign: number) => {
      const [px, py] = [x + outward[0] * PROBE * sign, y + outward[1] * PROBE * sign];
      return roof.covers(px, py) ? (roof.heightAt(px, py) - height) / PROBE : 0;
    };
    // Qirraning karnizga tushgan uchi karniz chizig'i bo'yicha 45° da kesiladi. Endovaning yuqori uchi ham: kon'yokdan oshib chiqmaydi.
    const skewAt = (own: number, other: number) => (kind === "hip" && own < 1e-3 ? 1 : kind === "valley" ? (own < other ? -1 : 1) : 0);
    return {
      a, b, outward, turnA: null, turnB: null, plus: rise(1), minus: rise(-1),
      skewA: skewAt(a[1], b[1]), skewB: -skewAt(b[1], a[1]),
    };
  });
}

/** Tom yuzasidan `lift` balandlikdagi nuqta, qirradan `out` metr narida */
const onSlope = ({ plus, minus }: EdgeRail, lift: number, out: number) => {
  const rise = out < 0 ? minus : plus;
  return lift * Math.hypot(1, rise) + rise * Math.abs(out);
};

/** Yarmi berilgan kesim, ikkinchi yarmi ko'zgudagidek. Nuqta: [qirradan masofa, list ustidan balandlik]. */
const mirrored = (half: Polygon, lift: number) => (rail: EdgeRail): Polygon =>
  [...half.map(([out, up]): Point => [-out, up]), ...half.toReversed().filter(([out]) => out > 0)]
    .map(([out, up]) => [out, onSlope(rail, lift, out) + up]);

/** Yarim dumaloq kon'yok: yoy va ikki qanot */
const rounded = (lift: number) => (rail: EdgeRail): Polygon => {
  const radius = 0.075;
  const wing = (sign: number): Polygon => [[0.15, -0.016], [0.146, 0.005], [radius, 0.01]].map(([out, up]) => [sign * out, onSlope(rail, lift, sign * out) + up]);
  const base = Math.max(onSlope(rail, lift, radius), onSlope(rail, lift, -radius)) + 0.01;
  const arc = Array.from({ length: 13 }, (_, index): Point => {
    const angle = Math.PI * (1 - index / 12);
    return [radius * Math.cos(angle), base + radius * Math.sin(angle)];
  });
  return [...wing(-1), ...arc, ...wing(1).toReversed()];
};

const PLAIN: Polygon = [[0.12, -0.016], [0.116, 0.005], [0, 0.012]];
const BEADED: Polygon = [[0.16, -0.018], [0.155, 0.005], [0.024, 0.01], [0.017, 0.028], [0, 0.036]];
const SHAPED: Polygon = [[0.16, -0.018], [0.155, 0.005], [0.065, 0.01], [0.052, 0.05], [0.03, 0.062], [0, 0.05]];
const VALLEY: Polygon = [[0.14, -0.012], [0.134, 0.006], [0, 0.004]];
const VALLEY_SHAPED: Polygon = [[0.16, -0.012], [0.154, 0.006], [0.035, 0.004], [0, 0.045]];

function ridgeSection(id: string | undefined, lift: number): Section<EdgeRail> {
  if (id === "ridge-round") return rounded(lift);
  return mirrored(id === "ridge-shaped" ? SHAPED : id === "ridge" ? BEADED : PLAIN, lift);
}

/** Yon chet plankasi: ustki tokcha, pastga tushgan yuzi va qayrilgan uchi */
const vergeSection = (lift: number, drop: number) => (rail: EdgeRail): Polygon => {
  const top = onSlope(rail, lift, 0) + 0.008;
  return [[-0.13, onSlope(rail, lift, -0.13) - 0.008], [-0.125, onSlope(rail, lift, -0.125) + 0.006], [-0.02, top], [-0.012, top + 0.014], [0.016, top + 0.01], [0.016, -drop], [0.002, -drop - 0.012]];
};

/** 1 metrlik bo'laklardan yig'ilgan planka: ulanishlari ingichka chiziq bo'lib ko'rinadi */
function TrimRun({ rails, section, color }: { rails: EdgeRail[]; section: Section<EdgeRail>; color: string }) {
  const geometry = useDisposable(() => railGeometry(rails, section, { smooth: true, caps: true }), [rails, section]);
  const joints = useDisposable(() => jointsGeometry(rails, section, PIECE), [rails, section]);
  return (
    <>
      <mesh geometry={geometry} castShadow receiveShadow><Metal color={color} /></mesh>
      <lineSegments geometry={joints}><lineBasicMaterial color={shade(color, -0.55)} transparent opacity={0.55} /></lineSegments>
    </>
  );
}

/** Listlar ustidagi qirralar: kon'yok, qirra, endova va yon chetlar. Har biri o'z kesimida. */
export function RoofEdges({ roof, profile, hex, trims }: { roof: Roof; profile: ProfileKey; hex: string; trims: ChosenTrim[] }) {
  const lift = coverHeight(profile);
  const [ridge, valley, verge] = [trimAt(trims, "ridge")?.id, trimAt(trims, "valley")?.id, trimAt(trims, "verge")];
  const drop = 0.13 + (verge ? verge.height / 100 : 0);

  const rails = useMemo(() => {
    const of = (...kinds: EdgeKind[]) => kinds.flatMap((kind) => edgeRails(roof, kind));
    return { caps: of("ridge", "hip", "break"), valleys: of("valley"), verges: of("verge", "top") };
  }, [roof]);
  const sections = useMemo(() => ({
    caps: ridgeSection(ridge, lift),
    valleys: mirrored(valley === "valley-shaped" ? VALLEY_SHAPED : VALLEY, lift),
    verges: vergeSection(lift, drop),
  }), [ridge, valley, lift, drop]);

  return (
    <>
      <TrimRun rails={rails.valleys} section={sections.valleys} color={shade(hex, valley ? 0.06 : -0.08)} />
      <TrimRun rails={rails.caps} section={sections.caps} color={shade(hex, ridge ? 0.06 : 0)} />
      <TrimRun rails={rails.verges} section={sections.verges} color={shade(hex, verge ? 0.06 : 0)} />
    </>
  );
}
