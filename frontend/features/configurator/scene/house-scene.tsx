"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { useMemo } from "react";
import { NeutralToneMapping, Shape, Vector2 } from "three";
import { pipeCount, pipeSpots } from "../calc/pipes";
import { type Polygon, rangeOf } from "../calc/polygon";
import { eaveLevel, type Wall } from "../calc/walls";
import { colorOf } from "../catalog";
import type { Model, Settings } from "../project";
import { shade } from "../shade";
import { trimAt, trimHex } from "../trims";
import { CameraRig, type Shot } from "./camera-rig";
import { Arches } from "./arches-model";
import { Cornice, MansardCornice } from "./cornice-model";
import { eaveRails, Eaves } from "./eaves-model";
import { RoofEdges } from "./edge-trims";
import { coverHeight } from "./geometry";
import { Downpipes } from "./gutter-model";
import { Matte, WOOD } from "./materials";
import { RoofFrame, Sheets, Underlay } from "./roof-model";
import { SnowGuard } from "./snow-guard";
import { Lights, Surroundings } from "./surroundings";
import { CLADDING, WallsModel } from "./walls-model";
import { Fence, Yard } from "./yard-model";

/** house: butun uy, cornice: karniz yaqindan */
export type View = "house" | "cornice";
export type SceneProps = {
  plan: Polygon;
  model: Model;
  settings: Settings;
  view: View;
  /** List o'rniga stropila ko'rinadi */
  showFrame: boolean;
  /** Listlar yopilayotganda nechtasi terilgani, aks holda null */
  laid: number | null;
  spinning: boolean;
  onTouch: () => void;
};

const FOV = 34;

/** Devor ichki tomoni: shift cheti devordan chiqib qolmaydi */
const WALL_THICKNESS = 0.1;

/** Shift plitasi: stropila ochilganda uy ichi bo'sh ko'rinmaydi */
function Ceiling({ walls, level }: { walls: Wall[]; level: number }) {
  const shape = useMemo(() => new Shape(walls.map(({ a, outward }, index) => {
    const previous = walls.at(index - 1)!.outward;
    return new Vector2(a[0] - (outward[0] + previous[0]) * WALL_THICKNESS, a[1] - (outward[1] + previous[1]) * WALL_THICKNESS);
  })), [walls]);
  return <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, level, 0]} receiveShadow><shapeGeometry args={[shape]} /><Matte color={shade(WOOD, 0.25)} /></mesh>;
}

function HouseModel({ plan, model, settings, showFrame, laid }: Pick<SceneProps, "plan" | "model" | "settings" | "showFrame" | "laid">) {
  const { roof, walls, openings, arches, panels, drawnRoof, yardFence } = model;
  const { house: { wallHeight, overhang, sheets, fence }, materials, trims } = settings;
  const { hex } = colorOf(materials.roof.ral);
  const surfaces = useMemo(() => drawnRoof.map(({ surface }) => surface), [drawnRoof]);
  const rails = useMemo(() => eaveRails(roof), [roof]);
  const spots = useMemo(() => pipeSpots(walls, openings, pipeCount(roof)), [walls, openings, roof]);
  const level = eaveLevel(roof, wallHeight);
  const cornice = trimAt(trims, "cornice");
  const mansardCornice = trimAt(trims, "break");
  const flashing = trimAt(trims, "eave");
  const isOpen = showFrame || laid !== null;

  return (
    <>
      <WallsModel model={model} settings={settings} />
      <Ceiling walls={walls} level={wallHeight - 0.03} />
      <group position={[0, level, 0]}>
        {(!showFrame || laid !== null) && <Sheets panels={drawnRoof} material={materials.roof} working={sheets.roof.working} isOpen={laid !== null} laid={laid} />}
        {!isOpen && <Underlay surfaces={surfaces} />}
        {!isOpen && <RoofEdges roof={roof} profile={materials.roof.profile} hex={hex} trims={trims} />}
        {!isOpen && trimAt(trims, "snow") && <SnowGuard rails={rails} roof={roof} profile={materials.roof.profile} hex={hex} />}
        {!isOpen && mansardCornice && <MansardCornice roof={roof} chosen={mansardCornice} lift={coverHeight(materials.roof.profile)} hex={trimHex(mansardCornice, hex)} />}
        {!isOpen && arches.length > 0 && <Arches arches={arches} walls={walls} lift={coverHeight(materials.roof.profile)} hex={hex} />}
        {isOpen && <RoofFrame surfaces={surfaces} />}
        <Eaves rails={rails} hex={hex} trims={trims} />
      </group>
      <Downpipes
        spots={spots} level={level} overhang={overhang} hex={hex} cover={panels.walls.length > 0 ? CLADDING : 0}
        clear={(cornice ? cornice.height / 100 : 0) + (flashing ? flashing.height / 100 : 0)}
      />
      {cornice && <Cornice walls={walls} chosen={cornice} overhang={overhang} hex={trimHex(cornice, hex)} top={level - 0.03 - (flashing ? flashing.height / 100 : 0)} />}
      <Yard plan={plan} />
      {yardFence.length > 0 && <Fence plan={plan} panels={yardFence} material={materials.fence} working={sheets.fence.working} height={fence.height} />}
    </>
  );
}

function shotOf(view: View, aspect: number, center: [number, number], size: number, top: number, corner: [number, number], eave: number): Shot {
  const reach = size * 60;
  if (view === "cornice") return { target: [corner[0] - center[0], eave - 0.3, corner[1] - center[1]], distance: 5.5 * Math.max(1, 0.8 / aspect), yaw: 0.6, pitch: -0.16, reach };
  return { target: [0, top * 0.35, 0], distance: (size / Math.sin((FOV / 2 / 180) * Math.PI)) * Math.max(1, 1.15 / aspect), yaw: 0.65, pitch: 0.42, reach };
}

/** Oyna nisbatiga qarab uy to'liq sig'adigan masofa tanlanadi */
function Camera({ shotAt, ...rig }: { shotAt: (aspect: number) => Shot; shotKey: string; spinning: boolean; onTouch: () => void }) {
  const aspect = useThree(({ size }) => size.width / Math.max(1, size.height));
  return <CameraRig shot={shotAt(aspect)} {...rig} />;
}

export default function HouseScene({ plan, view, spinning, onTouch, ...house }: SceneProps) {
  const { model: { roof, yardFence }, settings: { house: { overhang, wallHeight } } } = house;
  const [[left, right], [back, front]] = [rangeOf(plan, 0), rangeOf(plan, 1)];
  const center: [number, number] = [(left + right) / 2, (back + front) / 2];
  const around = yardFence.length > 0 ? 4.5 : overhang;
  const eave = eaveLevel(roof, wallHeight);
  const top = eave + roof.height;
  const size = Math.max(7, Math.hypot(right - left + around * 2, front - back + around * 2, top) * 0.5);
  /** Ko'ruvchiga eng yaqin burchak: karniz shu yerdan ko'rsatiladi */
  const corner = plan.reduce((best, point) => (point[0] + point[1] > best[0] + best[1] ? point : best));

  return (
    <Canvas shadows="percentage" frameloop="demand" dpr={[1, 2]} camera={{ fov: FOV }} gl={{ antialias: true, toneMapping: NeutralToneMapping }} role="img" aria-label="Uyning 3D modeli tanlangan tom, devor va ranglar bilan">
      <Surroundings size={size} />
      <Lights size={size * 1.6} />
      <group position={[-center[0], 0, -center[1]]}><HouseModel plan={plan} {...house} /></group>
      <Camera shotAt={(aspect) => shotOf(view, aspect, center, size, top, corner, eave)} shotKey={view} spinning={spinning} onTouch={onTouch} />
    </Canvas>
  );
}
