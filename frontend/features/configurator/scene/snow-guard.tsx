"use client";

import { useMemo } from "react";
import { BackSide, FrontSide } from "three";
import type { Point, Polygon } from "../calc/polygon";
import type { Roof, Vector } from "../calc/roof";
import { PIECE, type ProfileKey } from "../catalog";
import { shade } from "../shade";
import { bandsOf, coverHeight, jointsGeometry, type Rail, railGeometry } from "./geometry";
import { Metal, PRIMER, STEEL } from "./materials";
import { useDisposable } from "./use-disposable";

/**
 * Qor to'sig'i kesimi, metr: [qiyalik bo'ylab pastga, list ustidan balandlik]. IRONEX suratlaridan olingan:
 * uchi o'tkir burchak, ikki yoni tekis, tagida tashqariga qayrilgan tokchalar. O'lchamlar taxminiy, haqiqiysi kelgach shu yerda almashtiriladi.
 */
const GUARD: Polygon = [[-0.062, 0.002], [-0.042, 0.004], [0, 0.095], [0.042, 0.004], [0.062, 0.002]];
/** Tokchani listga qotirgan samorezlar */
const SCREWS: Polygon[] = [-0.053, 0.053].map((at) => [[at - 0.006, 0.003], [at - 0.005, 0.01], [at + 0.005, 0.01], [at + 0.006, 0.003]]);
const SCREW_STEP = 0.5;

/** Karnizdan qiyalik bo'ylab yuqoriga, tepadan qaraganda, metr */
const INSET = 0.6;
const PROBE = 0.01;

/** `slope`: tom shu joyda har metrda qancha pastga tushadi */
type GuardRail = Rail & { slope: number };

/** Karnizga parallel chiziqlar. Qirra va endovaga yetmasdan tugaydi, yon chetgacha boradi. */
function guardRails(eaves: Rail[], roof: Roof): GuardRail[] {
  return eaves.flatMap(({ a, b, outward, turnA, turnB }) => {
    const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const [dx, dy] = [(b[0] - a[0]) / length, (b[2] - a[2]) / length];
    // Tashqi burchakda qirra ichkariga, ichki burchakda endova tashqariga ketadi
    const gap = (turn: Point | null, sign: number) => (turn ? INSET * Math.sign((turn[0] * dx + turn[1] * dy) * sign) + 0.2 : 0.15);
    const [from, to] = [gap(turnA, -1), length - gap(turnB, 1)];
    if (to - from < 0.3) return [];
    const [x, y] = [a[0] - outward[0] * INSET, a[2] - outward[1] * INSET];
    const heightAt = (along: number, out = 0) => roof.heightAt(x + dx * along + outward[0] * out, y + dy * along + outward[1] * out);
    const middle = (from + to) / 2;
    const at = (along: number): Vector => [x + dx * along, heightAt(middle), y + dy * along];
    return [{ a: at(from), b: at(to), outward, turnA: null, turnB: null, slope: (heightAt(middle, -PROBE) - heightAt(middle, PROBE)) / (2 * PROBE) }];
  });
}

/** Kesim list ustiga yotqiziladi: tom qanchalik tik bo'lsa, shunchalik buriladi */
const laidOn = (section: Polygon, lift: number) => ({ slope }: GuardRail): Polygon => {
  const stretch = Math.hypot(1, slope);
  return section.map(([down, up]) => [(down + (up + lift) * slope) / stretch, (up + lift - down * slope) / stretch]);
};

/** Qor to'sig'i: 1 metrlik bo'laklar, tashqarisi tom rangida, ichi kulrang */
export function SnowGuard({ rails: eaves, roof, profile, hex }: { rails: Rail[]; roof: Roof; profile: ProfileKey; hex: string }) {
  const lift = coverHeight(profile);
  const rails = useMemo(() => guardRails(eaves, roof), [eaves, roof]);
  const body = useDisposable(() => railGeometry(rails, laidOn(GUARD, lift)), [rails, lift]);
  const joints = useDisposable(() => jointsGeometry(rails, laidOn(GUARD, lift), PIECE), [rails, lift]);
  const [upper, lower] = SCREWS;
  const bands = useMemo(() => bandsOf(rails, SCREW_STEP, 0.012, SCREW_STEP / 2), [rails]);
  const upperScrews = useDisposable(() => railGeometry(bands, laidOn(upper, lift), { caps: true }), [bands, upper, lift]);
  const lowerScrews = useDisposable(() => railGeometry(bands, laidOn(lower, lift), { caps: true }), [bands, lower, lift]);
  return (
    <>
      <mesh geometry={body} castShadow receiveShadow><Metal color={shade(hex, 0.04)} side={FrontSide} /></mesh>
      <mesh geometry={body} receiveShadow><Metal color={PRIMER} side={BackSide} /></mesh>
      <lineSegments geometry={joints}><lineBasicMaterial color={shade(hex, -0.55)} transparent opacity={0.6} /></lineSegments>
      {[upperScrews, lowerScrews].map((geometry, index) => <mesh key={index} geometry={geometry}><Metal color={STEEL} /></mesh>)}
    </>
  );
}
