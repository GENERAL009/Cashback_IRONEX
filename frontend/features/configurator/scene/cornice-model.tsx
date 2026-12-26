"use client";

import { useMemo } from "react";
import { ExtrudeGeometry, Matrix4, Shape } from "three";
import type { Polygon } from "../calc/polygon";
import { pointOnWall, type Wall } from "../calc/walls";
import { CORNICE_HEX } from "../shade";
import { type ChosenTrim, type TrimDecor, trimOf } from "../trims";
import { railGeometry } from "./geometry";
import { type Beam, Beams, Instances } from "./instances";
import { Matte } from "./materials";
import { useDisposable } from "./use-disposable";
import { wallRails } from "./walls-model";

type Size = { depth: number; height: number };
const hasEave = (wall: Wall) => wall.hasEave;

/** `top`: karniz yuqorisi, metr. `overhang`: tom chiqishi, karniz chiqishi kiritilmasa shundan olinadi. */
export function Cornice({ walls, chosen, top, overhang }: { walls: Wall[]; chosen: ChosenTrim; top: number; overhang: number }) {
  const { section, decor } = trimOf(chosen.id);
  const height = Math.max(0.05, chosen.height / 100);
  const depth = chosen.depth === null ? Math.max(0.18, overhang - 0.02) : Math.max(0.05, chosen.depth / 100);

  const geometry = useDisposable(() => {
    const outline: Polygon = [[0, 0], ...section.map(([out, down]): [number, number] => [out * depth, -down * height])];
    return railGeometry(wallRails(walls, top, hasEave), outline, { smooth: true, caps: true });
  }, [walls, top, section, depth, height]);

  return (
    <>
      <mesh geometry={geometry} castShadow receiveShadow><Matte color={CORNICE_HEX} /></mesh>
      {decor && <Decor walls={walls} decor={decor} top={top} size={{ depth, height }} />}
    </>
  );
}

/** Naqsh qadami karniz balandligiga nisbatan */
const STEP: Record<TrimDecor, number> = { teeth: 0.55, brackets: 1.3, beads: 0.34 };
const MAX_PER_WALL = 600;

function Decor({ walls, decor, top, size: { depth, height } }: { walls: Wall[]; decor: TrimDecor; top: number; size: Size }) {
  const step = Math.max(0.08, height * STEP[decor]);
  const spots = useMemo(() => walls.filter(hasEave).flatMap((wall) => {
    const count = Math.min(MAX_PER_WALL, Math.floor(wall.length / step));
    return Array.from({ length: count }, (_, index) => ({ wall, along: ((index + 0.5) * wall.length) / count }));
  }), [walls, step]);

  if (decor === "teeth") return <Teeth spots={spots} step={step} top={top} depth={depth} height={height} />;
  return <Carved spots={spots} decor={decor} step={step} top={top} depth={depth} height={height} />;
}

type DecorProps = Size & { spots: { wall: Wall; along: number }[]; step: number; top: number };

function Teeth({ spots, step, top, depth, height }: DecorProps) {
  const beams = useMemo(() => spots.map(({ wall, along }): Beam => {
    const at = (shift: number) => pointOnWall(wall, along + shift * step, top - 0.62 * height, 0.4 * depth);
    return { a: at(-0.275), b: at(0.275) };
  }), [spots, step, top, depth, height]);
  return <Beams beams={beams} width={depth * 0.2} height={height * 0.28}><Matte color={CORNICE_HEX} /></Beams>;
}

function Carved({ spots, decor, step, top, depth, height }: DecorProps & { decor: "brackets" | "beads" }) {
  const [out, down] = decor === "beads" ? [0.36, 0.63] : [0.2, 0.3];
  const matrices = useMemo(() => spots.map(({ wall, along }) =>
    new Matrix4()
      .makeRotationY(Math.atan2(wall.outward[0], wall.outward[1]))
      .setPosition(...pointOnWall(wall, along, top - down * height, out * depth))), [spots, top, down, height, out, depth]);
  const bracket = useDisposable(() => bracketGeometry(depth, height, step * 0.28), [depth, height, step]);
  return (
    <Instances matrices={matrices}>
      {decor === "beads" ? <sphereGeometry args={[Math.min(height * 0.13, step * 0.45), 14, 10]} /> : <primitive object={bracket} attach="geometry" />}
      <Matte color={CORNICE_HEX} />
    </Instances>
  );
}

/** Karnizni ushlab turgandek ko'rinadigan egri tirgak */
function bracketGeometry(depth: number, height: number, width: number) {
  const shape = new Shape();
  shape.moveTo(0, 0);
  shape.lineTo(depth * 0.66, 0);
  shape.quadraticCurveTo(depth * 0.72, -height * 0.3, depth * 0.45, -height * 0.24);
  shape.quadraticCurveTo(depth * 0.12, -height * 0.2, depth * 0.12, -height * 0.5);
  shape.lineTo(0, -height * 0.5);
  const bevel = height * 0.02;
  const geometry = new ExtrudeGeometry(shape, { depth: width, bevelSize: bevel, bevelThickness: bevel, curveSegments: 14 });
  // Tirgak o'rtasi nol nuqtada, uchi devordan tashqariga (z) qaraydi
  return geometry.translate(0, 0, -width / 2).rotateY(-Math.PI / 2);
}
