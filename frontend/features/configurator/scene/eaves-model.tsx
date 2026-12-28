"use client";

import { useMemo } from "react";
import type { Point, Polygon } from "../calc/polygon";
import type { Roof, Vector } from "../calc/roof";
import { runsOf } from "../calc/trims";
import { shade } from "../shade";
import { type ChosenTrim, trimAt } from "../trims";
import { type Beam, Beams } from "./instances";
import { type Rail, railGeometry } from "./geometry";
import { Gutter } from "./gutter-model";
import { Metal } from "./materials";
import { useDisposable } from "./use-disposable";

/** Karniz chiziqlari tashqi yo'nalishi bilan. Burchakda ikki tomon tutashadi. */
export function eaveRails(roof: Roof): Rail[] {
  const runs = runsOf(roof.edges, "eave").map(({ a, b, length }) => {
    const [x, y] = [-(b[2] - a[2]) / length, (b[0] - a[0]) / length];
    const sign = roof.covers((a[0] + b[0]) / 2 + x * 0.05, (a[2] + b[2]) / 2 + y * 0.05) ? -1 : 1;
    return { a, b, outward: [x * sign, y * sign] as Point };
  });
  const turnAt = (point: Vector, own: (typeof runs)[number]) =>
    runs.find((run) => run !== own && [run.a, run.b].some((end) => Math.hypot(end[0] - point[0], end[2] - point[2]) < 1e-3))?.outward ?? null;
  return runs.map((run) => ({ ...run, turnA: turnAt(run.a, run), turnB: turnAt(run.b, run) }));
}

/** Tom chetidan pastga tushgan tasma */
const strip = (thickness: number, top: number, bottom: number): Polygon => [[0, top], [thickness, top], [thickness, bottom], [0, bottom]];
const FASCIA = { top: 0.02, bottom: -0.15 };

/** Karniz taxtasi, uning plankasi va tarnov */
export function Eaves({ rails, roof, hex, trims }: { rails: Rail[]; roof: Roof; hex: string; trims: ChosenTrim[] }) {
  const flashing = trimAt(trims, "eave");
  const height = flashing ? Math.max(0.03, flashing.height / 100) : 0;
  const hasGuard = trimAt(trims, "snow") !== undefined;

  const fascia = useDisposable(() => railGeometry(rails, strip(0.012, FASCIA.top, FASCIA.bottom - height), { caps: true }), [rails, height]);
  const guards = useMemo(() => (hasGuard ? rails.flatMap((rail) => snowGuard(rail, roof)) : []), [hasGuard, rails, roof]);
  return (
    <>
      <mesh geometry={fascia} castShadow receiveShadow><Metal color={shade(hex, height > 0 ? 0.06 : -0.08)} /></mesh>
      <Gutter rails={rails} hex={hex} />
      <Beams beams={guards} width={0.05} round><Metal color={shade(hex, 0.06)} /></Beams>
    </>
  );
}

/** Qor to'sig'i: karnizdan 60 sm yuqorida ikkita truba va tirgaklar */
function snowGuard({ a, b, outward }: Rail, roof: Roof): Beam[] {
  const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const at = (along: number, lift: number): Vector => {
    const share = along / length;
    const [x, y] = [a[0] + (b[0] - a[0]) * share - outward[0] * 0.6, a[2] + (b[2] - a[2]) * share - outward[1] * 0.6];
    return [x, roof.heightAt(x, y) + lift, y];
  };
  const [from, to] = [Math.min(0.7, length * 0.45), Math.max(length - 0.7, length * 0.55)];
  const posts = Math.max(1, Math.round((to - from) / 1.2));
  return [
    { a: at(from, 0.12), b: at(to, 0.12) },
    { a: at(from, 0.24), b: at(to, 0.24) },
    ...Array.from({ length: posts + 1 }, (_, index): Beam => {
      const along = from + ((to - from) * index) / posts;
      return { a: at(along, 0), b: at(along, 0.26) };
    }),
  ];
}
