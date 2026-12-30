"use client";

import { useMemo } from "react";
import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Matrix4, Shape, ShapeGeometry, Vector3 } from "three";
import { type Arch, ARCH_CASING } from "../calc/arches";
import type { Point, Polygon } from "../calc/polygon";
import { pointOnWall, type Wall } from "../calc/walls";
import { shade } from "../shade";
import { CASING, FRAME, Matte, Metal } from "./materials";
import { windowView } from "./textures";
import { useDisposable } from "./use-disposable";

/** Old yuzasi qiyalikdan shuncha oldinda turadi: to'lqinlar uni yopib qo'ymaydi */
const FRONT = 0.1;
/** Tomchasi old yuzadan shuncha chiqib turadi */
const EAVE = 0.09;
/** Deraza tagi arka tagidan shuncha baland */
const SILL = 0.14;
const SEGMENTS = 24;

/** Arka chizig'i: chap tagidan yoy bo'ylab o'ng tagigacha. `spring`: yoy boshlanadigan balandlik. */
const archLine = (radius: number, spring: number, bottom: number): Polygon => [
  [-radius, bottom],
  ...Array.from({ length: SEGMENTS + 1 }, (_, index): Point => {
    const angle = Math.PI * (1 - index / SEGMENTS);
    return [radius * Math.cos(angle), spring + radius * Math.sin(angle)];
  }),
  [radius, bottom],
];

function shapeOf(points: Polygon) {
  const shape = new Shape();
  points.forEach(([x, y], index) => (index ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  return shape;
}

/** Arka bo'ylab `outer` dan `inner` gacha tasma, `z` dan `depth` qalinlikda */
const band = (outer: Polygon, inner: Polygon, z: number, depth: number) =>
  new ExtrudeGeometry(shapeOf([...outer, ...inner.toReversed()]), { depth, bevelEnabled: false }).translate(0, 0, z);

/** Ikki chiziq orasiga tortilgan yuza */
function stretched(from: Vector3[], to: Vector3[]) {
  const vertices = from.slice(1).flatMap((next, index) => [from[index], to[index], next, next, to[index], to[index + 1]]);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices.flatMap((vertex) => vertex.toArray()), 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** Oyna rasmi butun derazaga bir marta yoyiladi */
function glassGeometry(line: Polygon, width: number, bottom: number, top: number) {
  const geometry = new ShapeGeometry(shapeOf(line));
  const position = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  for (let index = 0; index < position.count; index++) uv.setXY(index, position.getX(index) / width + 0.5, (position.getY(index) - bottom) / (top - bottom));
  return geometry;
}

type Bar = { x: number; y: number; length: number; turn: number };

/** Hamma arka bir xil o'lchamda, shuning uchun qismlari bir marta quriladi */
function partsOf({ width, height, steepness }: Pick<Arch, "width" | "height" | "steepness">, lift: number) {
  const half = width / 2;
  const outer = half + ARCH_CASING;
  const spring = height - outer;
  // Old yuza qiyalikka shu balandlikda tegadi
  const bottom = -FRONT * steepness;
  const cover = archLine(outer, spring, bottom);
  const onSlope = ([x, y]: Point, raise: number) => {
    const length = Math.hypot(1, steepness);
    return new Vector3(x, y + raise / length, -y / steepness + (raise * steepness) / length);
  };
  const apronTop = Math.min(SILL - 0.06, bottom + (lift + 0.05) * Math.hypot(1, steepness));
  const flange = archLine(outer + 0.11, spring, bottom);
  const geometries = {
    roof: stretched(cover.map(([x, y]) => new Vector3(x, y, FRONT + EAVE)), cover.map((point) => onSlope(point, -0.03))),
    flashing: stretched(cover.map((point) => onSlope(point, lift + 0.03)), flange.map((point) => onSlope(point, lift + 0.012))),
    // Old yuza tagidagi fartuk: suvni to'lqinlar ustiga tushiradi
    apron: stretched(
      [new Vector3(-outer - 0.11, apronTop, FRONT + 0.012), new Vector3(outer + 0.11, apronTop, FRONT + 0.012)],
      [onSlope([-outer - 0.11, bottom - 0.14], lift + 0.012), onSlope([outer + 0.11, bottom - 0.14], lift + 0.012)],
    ),
    edge: band(archLine(outer + 0.025, spring, bottom), archLine(outer - 0.012, spring, bottom), FRONT + EAVE - 0.05, 0.055),
    wall: new ShapeGeometry(shapeOf(cover)).translate(0, 0, FRONT),
    casing: band(archLine(outer - 0.012, spring, SILL), archLine(half, spring, SILL), FRONT, 0.045),
    glass: glassGeometry(archLine(half, spring, SILL), width, SILL, spring + half).translate(0, 0, FRONT + 0.008),
    frame: band(archLine(half, spring, SILL), archLine(half - 0.055, spring, SILL), FRONT, 0.035),
  };
  return {
    ...geometries,
    bars: [
      { x: 0, y: (SILL + spring + half) / 2, length: spring + half - SILL, turn: Math.PI / 2 },
      { x: 0, y: spring, length: width, turn: 0 },
      { x: 0, y: SILL + 0.028, length: width, turn: 0 },
      ...[Math.PI / 4, (3 * Math.PI) / 4].map((turn) => ({ x: (half / 2) * Math.cos(turn), y: spring + (half / 2) * Math.sin(turn), length: half, turn })),
    ] satisfies Bar[],
    sill: { y: SILL - 0.02, width: width + 2 * ARCH_CASING },
    dispose: () => Object.values(geometries).forEach((geometry) => geometry.dispose()),
  };
}

/** Mansard arkalari: yarim dumaloq tomcha, old yuzasida arkali deraza, atrofida qiyalikka yotgan planka */
export function Arches({ arches, walls, lift, hex }: { arches: Arch[]; walls: Wall[]; lift: number; hex: string }) {
  const { width, height, steepness } = arches[0];
  const parts = useDisposable(() => partsOf({ width, height, steepness }, lift), [width, height, steepness, lift]);
  const view = useDisposable(windowView, []);
  const matrices = useMemo(() => arches.map(({ wall, along, base, inset }) => {
    const { outward: [x, y] } = walls[wall];
    return new Matrix4().makeBasis(new Vector3(y, 0, -x), new Vector3(0, 1, 0), new Vector3(x, 0, y)).setPosition(...pointOnWall(walls[wall], along, base, -inset));
  }), [arches, walls]);

  return matrices.map((matrix, index) => (
    <group key={index} matrix={matrix} matrixAutoUpdate={false}>
      <mesh geometry={parts.roof} castShadow receiveShadow><Metal color={hex} /></mesh>
      <mesh geometry={parts.flashing} receiveShadow><Metal color={shade(hex, 0.06)} /></mesh>
      <mesh geometry={parts.apron} castShadow receiveShadow><Metal color={shade(hex, 0.06)} /></mesh>
      <mesh geometry={parts.edge} castShadow receiveShadow><Metal color={shade(hex, 0.06)} /></mesh>
      <mesh geometry={parts.wall} receiveShadow><Matte color={CASING} /></mesh>
      <mesh geometry={parts.casing} castShadow receiveShadow><Matte color={CASING} /></mesh>
      <mesh geometry={parts.glass}><meshStandardMaterial map={view} metalness={0.35} roughness={0.06} envMapIntensity={1.6} /></mesh>
      <mesh geometry={parts.frame} receiveShadow><meshStandardMaterial color={FRAME} roughness={0.4} /></mesh>
      {parts.bars.map(({ x, y, length, turn }, bar) => (
        <mesh key={bar} position={[x, y, FRONT + 0.018]} rotation={[0, 0, turn]} receiveShadow><boxGeometry args={[length, 0.045, 0.03]} /><meshStandardMaterial color={FRAME} roughness={0.4} /></mesh>
      ))}
      <mesh position={[0, parts.sill.y, FRONT + 0.05]} castShadow receiveShadow><boxGeometry args={[parts.sill.width, 0.035, 0.13]} /><Metal color={hex} /></mesh>
    </group>
  ));
}
