"use client";

import type { ThreeElements } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { DoubleSide } from "three";
import { colorOf, type HouseConfig, type PartConfig } from "./catalog";
import { sheetGeometry } from "./sheet-geometry";

/** Uy o'lchamlari, metr. Tom yuzasi: 13,86 × 5,77 × 2 = 160 m² */
const LENGTH = 13;
const DEPTH = 9;
const WALL = 3;
const PITCH = Math.PI / 6;
const EAVE = 0.5;
const GABLE_EAVE = 0.43;
const RISE = (DEPTH / 2) * Math.tan(PITCH);
const SLOPE = (DEPTH / 2 + EAVE) / Math.cos(PITCH);
const ROOF_WIDTH = LENGTH + GABLE_EAVE * 2;
const EAVE_Y = WALL - EAVE * Math.tan(PITCH) + 0.08;

const TRIM = "#1b1d21";
const STONE = "#3b3c40";
const WOOD = "#5d3a22";

type SheetProps = { width: number; length: number; part: PartConfig; top?: (x: number) => number } & Pick<ThreeElements["group"], "position" | "rotation">;

function Sheet({ width, length, part, top, ...place }: SheetProps) {
  const geometry = useMemo(() => sheetGeometry(width, length, part.profile, top), [width, length, part.profile, top]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} castShadow receiveShadow {...place}>
      <meshStandardMaterial color={colorOf(part.ral).hex} metalness={0.45} roughness={0.42} side={DoubleSide} />
    </mesh>
  );
}

function Box({ size, color, metalness = 0.1, roughness = 0.75, ...place }: {
  size: [number, number, number]; color: string; metalness?: number; roughness?: number;
} & Pick<ThreeElements["group"], "position" | "rotation">) {
  return (
    <mesh castShadow receiveShadow {...place}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} metalness={metalness} roughness={roughness} />
    </mesh>
  );
}

function Window({ width, height, ...place }: { width: number; height: number } & Pick<ThreeElements["group"], "position" | "rotation">) {
  return (
    <group {...place}>
      <Box size={[width + 0.18, height + 0.18, 0.14]} color={TRIM} metalness={0.5} roughness={0.5} />
      <mesh position={[0, 0, 0.075]}>
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial color="#2a1a0c" emissive="#ffb066" emissiveIntensity={0.85} roughness={0.15} />
      </mesh>
      <Box size={[0.06, height, 0.05]} color={TRIM} position={[0, 0, 0.09]} />
    </group>
  );
}

function RoofSlope({ part }: { part: PartConfig }) {
  const color = colorOf(part.ral).hex;
  return (
    <group position={[0, EAVE_Y, DEPTH / 2 + EAVE]} rotation={[PITCH - Math.PI / 2, 0, 0]}>
      <Sheet width={ROOF_WIDTH} length={SLOPE} part={part} />
      <Box size={[ROOF_WIDTH - 0.04, SLOPE, 0.05]} position={[0, SLOPE / 2, -0.05]} color={WOOD} />
      {[-1, 1].map((side) => (
        <Box key={side} size={[0.05, SLOPE, 0.24]} position={[(side * ROOF_WIDTH) / 2, SLOPE / 2, -0.02]} color={color} metalness={0.45} roughness={0.45} />
      ))}
      <mesh rotation={[0, 0, Math.PI / 2]} position={[0, -0.06, -0.06]} castShadow>
        <cylinderGeometry args={[0.08, 0.08, ROOF_WIDTH, 12]} />
        <meshStandardMaterial color={color} metalness={0.5} roughness={0.4} />
      </mesh>
    </group>
  );
}

function Roof({ part }: { part: PartConfig }) {
  return (
    <>
      <RoofSlope part={part} />
      <group rotation={[0, Math.PI, 0]}><RoofSlope part={part} /></group>
      <mesh position={[0, EAVE_Y + SLOPE * Math.sin(PITCH) + 0.07, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.13, 0.13, ROOF_WIDTH + 0.06, 16]} />
        <meshStandardMaterial color={colorOf(part.ral).hex} metalness={0.45} roughness={0.42} />
      </mesh>
    </>
  );
}

const PLINTH = 0.4;
const gableTop = (z: number) => WALL - PLINTH + RISE * (1 - Math.abs(z) / (DEPTH / 2));

function Walls({ part }: { part: PartConfig }) {
  return (
    <group>
      <Box size={[LENGTH + 0.12, PLINTH, DEPTH + 0.12]} position={[0, PLINTH / 2, 0]} color={STONE} roughness={0.95} />
      {/* List orqasidagi karkas: yorug'lik ichkaridan o'tib ketmasin */}
      <Box size={[LENGTH - 0.02, WALL - PLINTH, DEPTH - 0.02]} position={[0, PLINTH + (WALL - PLINTH) / 2, 0]} color={STONE} />
      {[0, Math.PI].map((angle) => (
        <group key={angle} rotation={[0, angle, 0]}>
          <Sheet width={LENGTH} length={WALL - PLINTH} part={part} position={[0, PLINTH, DEPTH / 2]} />
        </group>
      ))}
      {[Math.PI / 2, -Math.PI / 2].map((angle) => (
        <group key={angle} rotation={[0, angle, 0]}>
          <Sheet width={DEPTH} length={WALL} part={part} top={gableTop} position={[0, PLINTH, LENGTH / 2]} />
          <Window width={1.5} height={1.4} position={[-2.1, 1.85, LENGTH / 2 + 0.1]} />
          <Window width={1.5} height={1.4} position={[2.1, 1.85, LENGTH / 2 + 0.1]} />
        </group>
      ))}
      <Window width={2.1} height={1.45} position={[-4.4, 1.85, DEPTH / 2 + 0.1]} />
      <Window width={2.1} height={1.45} position={[4.4, 1.85, DEPTH / 2 + 0.1]} />
      <Window width={1.1} height={1.45} position={[1.75, 1.85, DEPTH / 2 + 0.1]} />
      <Box size={[1.25, 2.3, 0.14]} position={[-0.5, PLINTH + 1.15, DEPTH / 2 + 0.1]} color="#2b1c13" metalness={0.2} roughness={0.5} />
      <Box size={[0.05, 0.7, 0.06]} position={[-0.08, PLINTH + 1.1, DEPTH / 2 + 0.2]} color="#d4af37" metalness={0.9} roughness={0.3} />
      <Box size={[2.6, 0.2, 1.5]} position={[-0.5, 0.1, DEPTH / 2 + 0.8]} color={STONE} roughness={0.95} />
    </group>
  );
}

const FENCE_HEIGHT = 1.7;
const PANEL = 2.5;

/** Bir to'g'ri chiziqdagi panjara: ustunlar orasida profil listlari */
function FenceRun({ panels, part, ...place }: { panels: number; part: PartConfig } & Pick<ThreeElements["group"], "position" | "rotation">) {
  return (
    <group {...place}>
      {Array.from({ length: panels + 1 }, (_, index) => (
        <Box key={index} size={[0.1, FENCE_HEIGHT + 0.2, 0.1]} position={[index * PANEL, (FENCE_HEIGHT + 0.2) / 2, 0]} color={TRIM} metalness={0.6} roughness={0.45} />
      ))}
      {Array.from({ length: panels }, (_, index) => (
        <Sheet key={index} width={PANEL - 0.12} length={FENCE_HEIGHT - 0.15} part={part} position={[(index + 0.5) * PANEL, 0.15, -0.02]} />
      ))}
      {[0.12, FENCE_HEIGHT + 0.02].map((y) => (
        <Box key={y} size={[panels * PANEL, 0.06, 0.09]} position={[(panels * PANEL) / 2, y, 0]} color={TRIM} metalness={0.6} roughness={0.45} />
      ))}
    </group>
  );
}

function Fence({ part }: { part: PartConfig }) {
  return (
    <>
      <FenceRun part={part} panels={8} position={[-10, 0, -8]} />
      <FenceRun part={part} panels={6} position={[-10, 0, -7]} rotation={[0, -Math.PI / 2, 0]} />
      <FenceRun part={part} panels={3} position={[-10, 0, 8.1]} />
    </>
  );
}

export function HouseModel({ config }: { config: HouseConfig }) {
  return (
    <group>
      <Roof part={config.roof} />
      <Walls part={config.walls} />
      <Fence part={config.fence} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[60, 64]} />
        <meshStandardMaterial color="#1c1e20" roughness={0.95} />
      </mesh>
      <Box size={[2.6, 0.06, 9]} position={[-0.5, 0.03, 9.8]} color="#4a4a4d" roughness={0.9} />
    </group>
  );
}
