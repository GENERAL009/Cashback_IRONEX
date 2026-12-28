"use client";

import type { Polygon } from "../calc/polygon";
import type { Wall } from "../calc/walls";
import { CORNICE_HEX } from "../shade";
import { type ChosenTrim, trimOf } from "../trims";
import { railGeometry } from "./geometry";
import { Matte } from "./materials";
import { useDisposable } from "./use-disposable";
import { wallRails } from "./walls-model";

const hasEave = (wall: Wall) => wall.hasEave;

/** `top`: karniz yuqorisi, metr. `overhang`: tom chiqishi, karniz chiqishi kiritilmasa shundan olinadi. */
export function Cornice({ walls, chosen, top, overhang }: { walls: Wall[]; chosen: ChosenTrim; top: number; overhang: number }) {
  const { section } = trimOf(chosen.id);
  const height = Math.max(0.05, chosen.height / 100);
  const depth = chosen.depth === null ? Math.max(0.18, overhang - 0.02) : Math.max(0.05, chosen.depth / 100);

  const geometry = useDisposable(() => {
    const outline: Polygon = [[0, 0], ...section.map(([out, down]): [number, number] => [out * depth, -down * height])];
    return railGeometry(wallRails(walls, top, hasEave), outline, { smooth: true, caps: true });
  }, [walls, top, section, depth, height]);

  return <mesh geometry={geometry} castShadow receiveShadow><Matte color={CORNICE_HEX} /></mesh>;
}
