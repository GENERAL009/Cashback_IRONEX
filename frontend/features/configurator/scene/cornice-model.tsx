"use client";

import { useMemo } from "react";
import type { Point, Polygon } from "../calc/polygon";
import type { Roof } from "../calc/roof";
import type { Wall } from "../calc/walls";
import { PIECE } from "../catalog";
import { shade } from "../shade";
import { type ChosenTrim, trimOf } from "../trims";
import { roofRails } from "./eaves-model";
import { jointsGeometry, type Rail, railGeometry } from "./geometry";
import { Metal } from "./materials";
import { useDisposable } from "./use-disposable";
import { wallRails } from "./walls-model";

const hasEave = (wall: Wall) => wall.hasEave;

/** 1 metrlik bo'laklardan yig'ilgan karniz */
function Moulding({ rails, outline, hex }: { rails: Rail[]; outline: Polygon; hex: string }) {
  const geometry = useDisposable(() => railGeometry(rails, outline, { smooth: true, caps: true }), [rails, outline]);
  const joints = useDisposable(() => jointsGeometry(rails, outline.slice(1), PIECE), [rails, outline]);
  return (
    <>
      <mesh geometry={geometry} castShadow receiveShadow><Metal color={hex} /></mesh>
      <lineSegments geometry={joints}><lineBasicMaterial color={shade(hex, -0.55)} transparent opacity={0.5} /></lineSegments>
    </>
  );
}

const heightOf = ({ height }: ChosenTrim) => Math.max(0.05, height / 100);
const depthOf = ({ depth }: ChosenTrim, auto: number) => (depth === null ? auto : Math.max(0.05, depth / 100));

type Props = {
  walls: Wall[];
  chosen: ChosenTrim;
  /** Tom chetining tagi, metr */
  top: number;
  /** Tom chiqishi, karniz chiqishi kiritilmasa shundan olinadi */
  overhang: number;
  hex: string;
};

export function Cornice({ walls, chosen, top, overhang, hex }: Props) {
  const { section } = trimOf(chosen.id);
  const height = heightOf(chosen);
  const depth = depthOf(chosen, Math.max(0.18, overhang - 0.02));
  const rails = useMemo(() => wallRails(walls, top, hasEave), [walls, top]);
  const outline = useMemo<Polygon>(() => section.map(([out, down]) => [out * depth, -down * height]), [section, depth, height]);
  return <Moulding rails={rails} outline={outline} hex={hex} />;
}

/** Mansard tepasidagi karniz: tik qiyalik tugagan chiziq bo'ylab, tagi qiyalikka tegib turadi. `lift`: list qalinligi. */
export function MansardCornice({ roof, chosen, lift, hex }: { roof: Roof; chosen: ChosenTrim; lift: number; hex: string }) {
  const { section } = trimOf(chosen.id);
  const height = heightOf(chosen);
  const depth = depthOf(chosen, 0.18);
  const { lowerSlope } = roof;
  const rails = useMemo(() => roofRails(roof, "break", (x, y, [dx, dy]) => roof.heightAt(x + dx, y + dy) < roof.heightAt(x - dx, y - dy)), [roof]);
  const outline = useMemo<Polygon>(() => {
    // Qiyalik pastga qarab chiqib boradi: karniz shuncha oldinda turmasa, tagi tom ichiga kirib ketadi
    const front = height / lowerSlope + lift * 1.15;
    return [[-0.03, lift + 0.03], ...section.slice(1).map(([out, down]): Point => [front + out * depth, -down * height])];
  }, [section, depth, height, lift, lowerSlope]);
  return <Moulding rails={rails} outline={outline} hex={hex} />;
}
