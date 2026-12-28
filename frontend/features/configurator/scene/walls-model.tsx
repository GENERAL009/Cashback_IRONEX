"use client";

import { useMemo } from "react";
import type { Polygon } from "../calc/polygon";
import { type Opening, PLINTH, pointOnWall, type Wall, wallSurface } from "../calc/walls";
import { colorOf } from "../catalog";
import type { Model, Settings } from "../project";
import { shade } from "../shade";
import { trimAt } from "../trims";
import { type Beam, Beams } from "./instances";
import { flatGeometry, type Rail, railGeometry } from "./geometry";
import { DOOR, GOLD, Matte, Metal, PLASTER, STONE, TRIM } from "./materials";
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
  const { house: { wallHeight, sheets }, materials, trims } = settings;
  const plaster = useDisposable(() => flatGeometry(walls.map((wall) => wallSurface(wall, roof, wallHeight, 0))), [walls, roof, wallHeight]);
  const base = useDisposable(() => railGeometry(wallRails(walls, 0), BASE), [walls]);
  const isClad = panels.walls.length > 0;

  return (
    <>
      <mesh geometry={plaster} castShadow receiveShadow><Matte color={isClad ? shade(colorOf(materials.walls.ral).hex, -0.4) : PLASTER} /></mesh>
      <mesh geometry={base} castShadow receiveShadow><Matte color={STONE} /></mesh>
      {isClad && <Sheets panels={panels.walls} material={materials.walls} working={sheets.walls.working} />}
      <Openings walls={walls} openings={openings} width={settings.windows.width} depth={isClad ? 0.06 : 0} />
      <DripEdges walls={walls} openings={openings} width={settings.windows.width} hex={colorOf(materials.roof.ral).hex} sill={trimAt(trims, "sill")?.height} plinth={trimAt(trims, "plinth")?.height} />
    </>
  );
}

type OpeningsProps = { walls: Wall[]; openings: Opening[]; width: number };
const WINDOW_HEIGHT = 1.3;
const DOOR_SIZE = { width: 1.15, height: 2.25 };
/** Derazalar orasida devor ko'rinib tursin */
const windowWidth = (width: number) => Math.min(Math.max(width, 0.5), 2.2);

/** Bitta kenglikdagi gorizontal bo'lak: rom, oyna, tokcha */
const across = (wall: Wall, along: number, width: number, height: number, out: number): Beam =>
  ({ a: pointOnWall(wall, along - width / 2, height, out), b: pointOnWall(wall, along + width / 2, height, out) });

/** `depth`: list bilan yopilgan devorda rom shuncha oldinga chiqadi */
function Openings({ walls, openings, width, depth }: OpeningsProps & { depth: number }) {
  const parts = useMemo(() => {
    const windows = openings.filter(({ kind }) => kind === "window");
    const size = windowWidth(width);
    const at = ({ wall, along, center }: Opening, wide: number, out: number, up = 0) => across(walls[wall], along, wide, center + up, out + depth);
    const doors = openings.filter(({ kind }) => kind === "door");
    return {
      frames: windows.map((opening) => at(opening, size, 0.03)),
      glass: windows.map((opening) => at(opening, size - 0.16, 0.055)),
      mullions: windows.map((opening) => at(opening, 0.06, 0.08)),
      doorFrames: doors.map((opening) => at(opening, DOOR_SIZE.width + 0.2, 0.04)),
      doors: doors.map((opening) => at(opening, DOOR_SIZE.width, 0.07, -0.03)),
      handles: doors.map(({ wall, along, center }): Beam => ({
        a: pointOnWall(walls[wall], along + 0.42, center - 0.3, 0.17 + depth), b: pointOnWall(walls[wall], along + 0.42, center + 0.3, 0.17 + depth),
      })),
      steps: doors.map(({ wall, along }) => across(walls[wall], along, 2.2, 0.09, 0.7)),
    };
  }, [walls, openings, width, depth]);

  return (
    <>
      <Beams beams={parts.frames} width={0.08} height={WINDOW_HEIGHT}><meshStandardMaterial color={TRIM} metalness={0.5} roughness={0.5} /></Beams>
      <Beams beams={parts.glass} width={0.05} height={WINDOW_HEIGHT - 0.16}>
        <meshStandardMaterial color="#2a1a0c" emissive="#ffc27a" emissiveIntensity={0.62} roughness={0.15} />
      </Beams>
      <Beams beams={parts.mullions} width={0.04} height={WINDOW_HEIGHT - 0.1}><meshStandardMaterial color={TRIM} metalness={0.5} roughness={0.5} /></Beams>
      <Beams beams={parts.doorFrames} width={0.1} height={DOOR_SIZE.height + 0.1}><meshStandardMaterial color={TRIM} metalness={0.5} roughness={0.5} /></Beams>
      <Beams beams={parts.doors} width={0.1} height={DOOR_SIZE.height - 0.05}><meshStandardMaterial color={DOOR} metalness={0.2} roughness={0.5} /></Beams>
      <Beams beams={parts.handles} width={0.04} round><meshStandardMaterial color={GOLD} metalness={0.9} roughness={0.3} /></Beams>
      <Beams beams={parts.steps} width={1.3} height={0.18}><Matte color={STONE} /></Beams>
    </>
  );
}

/** Deraza va sokol suv qaytargichlari, balandligi sm da. Tanlanmagani chizilmaydi. */
function DripEdges({ walls, openings, width, hex, sill, plinth }: OpeningsProps & { hex: string; sill?: number; plinth?: number }) {
  const metres = (height = 0) => Math.max(0.04, height / 100);
  const [sillHeight, plinthHeight] = [metres(sill), metres(plinth)];
  const sills = useMemo(() => (sill === undefined ? [] : openings
    .filter(({ kind }) => kind === "window")
    .map(({ wall, along, center }) => across(walls[wall], along, windowWidth(width) + 0.1, center - WINDOW_HEIGHT / 2 - sillHeight / 2, 0.11))), [walls, openings, width, sill, sillHeight]);
  const plinths = useMemo(() => {
    if (plinth === undefined) return [];
    const half = DOOR_SIZE.width / 2 + 0.08;
    return walls.flatMap((wall, index) => {
      const door = openings.find((opening) => opening.wall === index && opening.kind === "door");
      // Eshik oldida uziladi
      const spans = door ? [[-0.1, door.along - half], [door.along + half, wall.length + 0.1]] : [[-0.1, wall.length + 0.1]];
      const height = PLINTH + plinthHeight / 2;
      return spans.filter(([from, to]) => to > from).map(([from, to]): Beam => ({ a: pointOnWall(wall, from, height, 0.08), b: pointOnWall(wall, to, height, 0.08) }));
    });
  }, [walls, openings, plinth, plinthHeight]);

  return (
    <>
      <Beams beams={sills} width={0.2} height={sillHeight}><Metal color={shade(hex, 0.14)} /></Beams>
      <Beams beams={plinths} width={0.14} height={plinthHeight}><Metal color={shade(hex, 0.14)} /></Beams>
    </>
  );
}
