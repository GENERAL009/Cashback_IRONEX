"use client";

import { useMemo } from "react";
import { BackSide, FrontSide } from "three";
import type { Polygon } from "../calc/polygon";
import type { Vector } from "../calc/roof";
import { pointOnWall } from "../calc/walls";
import type { PipeSpot } from "../calc/pipes";
import { PIECE, PIPE_PIECE } from "../catalog";
import { shade } from "../shade";
import { type Beam, Beams } from "./instances";
import { bandsOf, endsOf, jointsGeometry, type Rail, railGeometry } from "./geometry";
import { Metal, PRIMER } from "./materials";
import { useDisposable } from "./use-disposable";

/**
 * Tarnov kesimi, metr: [karnizdan tashqariga, yuqoriga]. IRONEX tarnovining rasmlaridan olingan: orqasi tekis,
 * tagi yassi, oldi ikki pog'onali, labi ichkariga qayrilgan. O'lchamlar taxminiy, haqiqiysi kelgach shu yerda almashtiriladi.
 */
const GUTTER: Polygon = [
  [0.016, -0.035], [0.016, -0.14], [0.13, -0.14], [0.14, -0.126], [0.14, -0.072], [0.158, -0.062], [0.158, 0.002], [0.147, 0.016],
];
/** Tarnov tagidagi quvur og'zi */
const OUTLET = { out: 0.078, up: -0.14 };

/** Kesimni tashqariga `by` metr kengaytiradi: ulagich tarnov ustidan o'raladi */
const around = (section: Polygon, by: number): Polygon => section.slice(1).map(([out, up], index, rest) =>
  [out + (index === 0 ? -by * 0.5 : by), up - (index < 2 ? by : index === rest.length - 1 ? -by : 0)]);
const CONNECTOR = around(GUTTER, 0.004);
/** Ikki chetini tortib turadigan ilgak */
const STRAP: Polygon = [[0.016, -0.036], [0.05, -0.022], [0.147, 0.014], [0.147, 0.018], [0.05, -0.018], [0.016, -0.032]];

/** Tarnov: 1 metrlik bo'laklar, ulagichlar, ilgaklar va yopiq uchlar */
export function Gutter({ rails, hex }: { rails: Rail[]; hex: string }) {
  const body = useDisposable(() => railGeometry(rails, GUTTER), [rails]);
  const ends = useDisposable(() => railGeometry(endsOf(rails), GUTTER, { caps: true }), [rails]);
  const connectors = useDisposable(() => railGeometry(bandsOf(rails, PIECE, 0.045), CONNECTOR), [rails]);
  const joints = useDisposable(() => jointsGeometry(rails, CONNECTOR, PIECE), [rails]);
  const straps = useDisposable(() => railGeometry(bandsOf(rails, PIECE, 0.025, PIECE / 2), STRAP), [rails]);
  return (
    <>
      {/* Tashqarisi bo'yalgan, ichi kulrang grunt */}
      <mesh geometry={body} castShadow receiveShadow><Metal color={hex} side={BackSide} /></mesh>
      <mesh geometry={body} receiveShadow><Metal color={PRIMER} side={FrontSide} /></mesh>
      <mesh geometry={ends} castShadow receiveShadow><Metal color={hex} /></mesh>
      <mesh geometry={connectors} castShadow receiveShadow><Metal color={shade(hex, 0.05)} /></mesh>
      <lineSegments geometry={joints}><lineBasicMaterial color={shade(hex, -0.55)} transparent opacity={0.5} /></lineSegments>
      <mesh geometry={straps} castShadow><Metal color={PRIMER} /></mesh>
    </>
  );
}

const PIPE = 0.09;
/** Quvur devordan shuncha narida */
const GAP = 0.075;

/**
 * Quvurlar: tarnov og'zi, ikki tirsak, standart uzunlikdagi bo'laklar, qisqichlar va suvni uydan nari otadigan uchi.
 * `level`: tom cheti balandligi, `clear`: tarnov tagidan shuncha pastgacha devor yonida karniz turadi, `cover`: devor listi qalinligi.
 */
export function Downpipes({ spots, level, overhang, clear, cover, hex }: { spots: PipeSpot[]; level: number; overhang: number; clear: number; cover: number; hex: string }) {
  const { pipes, elbows, sleeves, funnels, clamps } = useMemo(() => {
    const parts = { pipes: [] as Beam[], elbows: [] as Beam[], sleeves: [] as Beam[], funnels: [] as Beam[], clamps: [] as Beam[] };
    for (const { wall, along } of spots) {
      const at = (out: number, height: number): Vector => pointOnWall(wall, along, height, out);
      const [far, near, mouth] = [overhang + OUTLET.out, GAP + cover, level + OUTLET.up];
      const bend = Math.max(0.6, mouth - 0.1 - clear);
      const straight = Math.max(0.45, bend - Math.max(0.05, (far - near) * 0.75));
      const path = [at(far, mouth), at(far, bend), at(near, straight), at(near, 0.24), at(near + 0.17, 0.13)];
      parts.funnels.push({ a: at(far, mouth + 0.01), b: at(far, mouth - 0.05) });
      path.slice(1).forEach((point, index) => parts.pipes.push({ a: path[index], b: point }));
      // Tirsak: ikki bo'lak tutashgan joyda qiya xalqa
      for (const point of path.slice(1, -1)) parts.elbows.push({ a: [point[0], point[1] - 0.045, point[2]], b: [point[0], point[1] + 0.045, point[2]] });
      for (let height = straight - PIPE_PIECE; height > 0.45; height -= PIPE_PIECE) parts.sleeves.push({ a: at(near, height - 0.03), b: at(near, height + 0.03) });
      for (let height = straight - PIPE_PIECE * 0.35; height > 0.45; height -= PIPE_PIECE) parts.clamps.push({ a: at(cover, height), b: at(near + PIPE / 2 + 0.006, height) });
    }
    return parts;
  }, [spots, level, overhang, clear, cover]);

  return (
    <>
      <Beams beams={pipes} width={PIPE} round><Metal color={hex} /></Beams>
      <Beams beams={elbows} width={PIPE + 0.012} round><Metal color={hex} /></Beams>
      <Beams beams={sleeves} width={PIPE + 0.012} round><Metal color={shade(hex, 0.05)} /></Beams>
      <Beams beams={funnels} width={PIPE + 0.03} round><Metal color={hex} /></Beams>
      <Beams beams={clamps} width={PIPE + 0.016} height={0.022}><Metal color={shade(hex, -0.3)} /></Beams>
    </>
  );
}
