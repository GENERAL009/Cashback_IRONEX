"use client";

import type { Point, Polygon } from "../calc/polygon";
import type { Roof, Vector } from "../calc/roof";
import { runsOf } from "../calc/trims";
import { shade } from "../shade";
import { type ChosenTrim, LUX_GUTTER, trimAt } from "../trims";
import { type Rail, railGeometry } from "./geometry";
import { Gutter, GUTTER } from "./gutter-model";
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
export function Eaves({ rails, hex, trims }: { rails: Rail[]; hex: string; trims: ChosenTrim[] }) {
  const flashing = trimAt(trims, "eave");
  const height = flashing ? Math.max(0.03, flashing.height / 100) : 0;

  const fascia = useDisposable(() => railGeometry(rails, strip(0.012, FASCIA.top, FASCIA.bottom - height), { caps: true }), [rails, height]);
  return (
    <>
      <mesh geometry={fascia} castShadow receiveShadow><Metal color={shade(hex, height > 0 ? 0.06 : -0.08)} /></mesh>
      <Gutter rails={rails} section={trimAt(trims, "gutter") ? LUX_GUTTER : GUTTER} hex={hex} />
    </>
  );
}
