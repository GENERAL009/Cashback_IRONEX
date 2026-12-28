"use client";

import { DoubleSide } from "three";
import type { Polygon } from "../calc/polygon";
import { PLINTH, pointOnWall, type Wall, wallSurface } from "../calc/walls";
import { colorOf } from "../catalog";
import type { Model, Settings } from "../project";
import { shade } from "../shade";
import { flatGeometry, type Rail, railGeometry } from "./geometry";
import { CASING, Matte, PLASTER } from "./materials";
import { Openings } from "./openings-model";
import { Sheets } from "./roof-model";
import { plasterBump, stoneWall } from "./textures";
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

const BASE: Polygon = [[0.05, PLINTH - 0.03], [0.05, 0]];
/** Sokol ustidagi qiya tokcha */
const LEDGE: Polygon = [[0, PLINTH + 0.02], [0.075, PLINTH], [0.075, PLINTH - 0.03], [0.05, PLINTH - 0.03]];
/** Uy atrofidagi beton yo'lka */
const APRON: Polygon = [[0.05, 0.05], [0.75, 0.025], [0.75, 0]];

/** Devor listi qalinligi: deraza, eshik va quvurlar shuncha oldinga chiqadi */
export const CLADDING = 0.06;

export function WallsModel({ model, settings }: { model: Model; settings: Settings }) {
  const { roof, walls, openings, panels } = model;
  const { house: { wallHeight, sheets }, materials } = settings;
  const plaster = useDisposable(() => flatGeometry(walls.map((wall) => wallSurface(wall, roof, wallHeight, 0))), [walls, roof, wallHeight]);
  const base = useDisposable(() => railGeometry(wallRails(walls, 0), BASE), [walls]);
  const ledge = useDisposable(() => railGeometry(wallRails(walls, 0), LEDGE), [walls]);
  const apron = useDisposable(() => railGeometry(wallRails(walls, 0), APRON), [walls]);
  const bump = useDisposable(plasterBump, []);
  const stones = useDisposable(stoneWall, []);
  const isClad = panels.walls.length > 0;

  return (
    <>
      <mesh geometry={plaster} castShadow receiveShadow><meshStandardMaterial color={isClad ? shade(colorOf(materials.walls.ral).hex, -0.4) : PLASTER} bumpMap={bump} bumpScale={1.2} roughness={0.95} side={DoubleSide} /></mesh>
      <mesh geometry={base} castShadow receiveShadow><meshStandardMaterial map={stones} bumpMap={stones} bumpScale={2} roughness={0.9} side={DoubleSide} /></mesh>
      <mesh geometry={ledge} castShadow receiveShadow><Matte color={CASING} /></mesh>
      <mesh geometry={apron} receiveShadow><Matte color="#a5a29b" /></mesh>
      {isClad && <Sheets panels={panels.walls} material={materials.walls} working={sheets.walls.working} />}
      <Openings walls={walls} openings={openings} depth={isClad ? CLADDING : 0} hex={colorOf(materials.roof.ral).hex} />
    </>
  );
}
