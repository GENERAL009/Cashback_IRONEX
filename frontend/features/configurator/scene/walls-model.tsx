"use client";

import { useMemo } from "react";
import type { Polygon } from "../calc/polygon";
import { type Opening, PLINTH, pointOnWall, type Wall, wallSurface } from "../calc/walls";
import { colorOf } from "../catalog";
import type { Model, Settings } from "../project";
import { shade } from "../shade";
import { type Beam, Beams } from "./instances";
import { flatGeometry, type Rail, railGeometry } from "./geometry";
import { DOOR, GOLD, Matte, PLASTER, STONE, TRIM } from "./materials";
import { Sheets } from "./roof-model";
import { useDisposable } from "./use-disposable";

/** Devorlar bo'ylab aylanib chiqadigan chiziq. `keep`: qaysi devorlarda bor. */
export function wallRails(walls: Wall[], height: number, keep: (wall: Wall) => boolean = () => true): Rail[] {
  return walls.flatMap((wall, index) => {
    const [previous, next] = [walls.at(index - 1)!, walls[(index + 1) % walls.length]];
    return keep(wall) ? [{
      a: pointOnWall(wall, 0, height, 0), b: pointOnWall(wall, wall.length, height, 0), outward: wall.outward,
      turnA: keep(previous) ? previous.outward : null, turnB: keep(next) ? next.outward : null,
    }] : [];
  });
}

const BASE: Polygon = [[0, PLINTH], [0.06, PLINTH], [0.06, 0]];

export function WallsModel({ model, settings }: { model: Model; settings: Settings }) {
  const { roof, walls, openings, panels } = model;
  const { house: { wallHeight, sheets }, materials } = settings;
  const plaster = useDisposable(() => flatGeometry(walls.map((wall) => wallSurface(wall, roof, wallHeight, 0))), [walls, roof, wallHeight]);
  const base = useDisposable(() => railGeometry(wallRails(walls, 0), BASE), [walls]);
  const isClad = panels.walls.length > 0;

  return (
    <>
      <mesh geometry={plaster} castShadow receiveShadow><Matte color={isClad ? shade(colorOf(materials.walls.ral).hex, -0.4) : PLASTER} /></mesh>
      <mesh geometry={base} castShadow receiveShadow><Matte color={STONE} /></mesh>
      {isClad && <Sheets panels={panels.walls} material={materials.walls} working={sheets.walls.working} />}
      <Openings walls={walls} openings={openings} depth={isClad ? 0.06 : 0} />
    </>
  );
}

const WINDOW = { width: 1.35, height: 1.3 };
const DOOR_SIZE = { width: 1.15, height: 2.25 };

/** Bitta kenglikdagi gorizontal bo'lak: rom, oyna, tokcha */
const across = (wall: Wall, along: number, width: number, height: number, out: number): Beam =>
  ({ a: pointOnWall(wall, along - width / 2, height, out), b: pointOnWall(wall, along + width / 2, height, out) });

/** `depth`: list bilan yopilgan devorda rom shuncha oldinga chiqadi */
function Openings({ walls, openings, depth }: { walls: Wall[]; openings: Opening[]; depth: number }) {
  const parts = useMemo(() => {
    const windows = openings.filter(({ kind }) => kind === "window");
    const at = ({ wall, along, center }: Opening, wide: number, out: number, up = 0) => across(walls[wall], along, wide, center + up, out + depth);
    const doors = openings.filter(({ kind }) => kind === "door");
    return {
      frames: windows.map((opening) => at(opening, WINDOW.width, 0.03)),
      glass: windows.map((opening) => at(opening, WINDOW.width - 0.16, 0.055)),
      mullions: windows.map((opening) => at(opening, 0.06, 0.08)),
      doorFrames: doors.map((opening) => at(opening, DOOR_SIZE.width + 0.2, 0.04)),
      doors: doors.map((opening) => at(opening, DOOR_SIZE.width, 0.07, -0.03)),
      handles: doors.map(({ wall, along, center }): Beam => ({
        a: pointOnWall(walls[wall], along + 0.42, center - 0.3, 0.17 + depth), b: pointOnWall(walls[wall], along + 0.42, center + 0.3, 0.17 + depth),
      })),
      steps: doors.map(({ wall, along }) => across(walls[wall], along, 2.2, 0.09, 0.7)),
    };
  }, [walls, openings, depth]);

  return (
    <>
      <Beams beams={parts.frames} width={0.08} height={WINDOW.height}><meshStandardMaterial color={TRIM} metalness={0.5} roughness={0.5} /></Beams>
      <Beams beams={parts.glass} width={0.05} height={WINDOW.height - 0.16}>
        <meshStandardMaterial color="#2a1a0c" emissive="#ffc27a" emissiveIntensity={0.62} roughness={0.15} />
      </Beams>
      <Beams beams={parts.mullions} width={0.04} height={WINDOW.height - 0.1}><meshStandardMaterial color={TRIM} metalness={0.5} roughness={0.5} /></Beams>
      <Beams beams={parts.doorFrames} width={0.1} height={DOOR_SIZE.height + 0.1}><meshStandardMaterial color={TRIM} metalness={0.5} roughness={0.5} /></Beams>
      <Beams beams={parts.doors} width={0.1} height={DOOR_SIZE.height - 0.05}><meshStandardMaterial color={DOOR} metalness={0.2} roughness={0.5} /></Beams>
      <Beams beams={parts.handles} width={0.04} round><meshStandardMaterial color={GOLD} metalness={0.9} roughness={0.3} /></Beams>
      <Beams beams={parts.steps} width={1.3} height={0.18}><Matte color={STONE} /></Beams>
    </>
  );
}
