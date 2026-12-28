"use client";

import { useMemo } from "react";
import type { Point, Polygon } from "../calc/polygon";
import type { Wall } from "../calc/walls";
import { PIECE } from "../catalog";
import { CORNICE_HEX, shade } from "../shade";
import { type ChosenTrim, trimOf } from "../trims";
import { jointsGeometry, railGeometry } from "./geometry";
import { Matte, Metal } from "./materials";
import { useDisposable } from "./use-disposable";
import { wallRails } from "./walls-model";

const hasEave = (wall: Wall) => wall.hasEave;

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
  const { section, isMetal } = trimOf(chosen.id);
  const height = Math.max(0.05, chosen.height / 100);
  const depth = chosen.depth === null ? Math.max(0.18, overhang - 0.02) : Math.max(0.05, chosen.depth / 100);

  const rails = useMemo(() => wallRails(walls, top, hasEave), [walls, top]);
  const outline = useMemo<Polygon>(() => {
    const points = section.map(([out, down]): Point => [out * depth, -down * height]);
    return isMetal ? points : [[0, 0], ...points];
  }, [section, isMetal, depth, height]);
  const geometry = useDisposable(() => railGeometry(rails, outline, { smooth: true, caps: true }), [rails, outline]);
  const joints = useDisposable(() => jointsGeometry(rails, outline.slice(1), PIECE), [rails, outline]);

  return (
    <>
      <mesh geometry={geometry} castShadow receiveShadow>{isMetal ? <Metal color={hex} /> : <Matte color={CORNICE_HEX} />}</mesh>
      {isMetal && <lineSegments geometry={joints}><lineBasicMaterial color={shade(hex, -0.55)} transparent opacity={0.5} /></lineSegments>}
    </>
  );
}
