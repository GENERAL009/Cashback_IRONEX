"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { CanvasTexture, PMREMGenerator, Shape, SRGBColorSpace, Vector2 } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { type Polygon, rangeOf } from "../calc/polygon";
import { eaveLevel, type Wall } from "../calc/walls";
import { colorOf } from "../catalog";
import type { Model, Settings } from "../project";
import { shade } from "../shade";
import { trimAt } from "../trims";
import { CameraRig, type Shot } from "./camera-rig";
import { Cornice } from "./cornice-model";
import { Eaves } from "./eaves-model";
import { Matte, WOOD } from "./materials";
import { RoofEdges, RoofFrame, Sheets, Underlay } from "./roof-model";
import { useDisposable } from "./use-disposable";
import { WallsModel } from "./walls-model";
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
const HORIZON = "#2c2f34";

/** Kechki osmon */
function sky() {
  const canvas = document.createElement("canvas");
  canvas.width = 2;
  canvas.height = 256;
  const context = canvas.getContext("2d")!;
  const gradient = context.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, "#0e1117");
  gradient.addColorStop(0.45, "#1e2329");
  gradient.addColorStop(0.62, HORIZON);
  gradient.addColorStop(1, HORIZON);
  context.fillStyle = gradient;
  context.fillRect(0, 0, 2, 256);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Osmon va metall yuzalarda yengil aks beradigan yorug'lik */
function Surroundings({ size }: { size: number }) {
  const { gl, scene, invalidate } = useThree();
  const background = useDisposable(sky, []);
  useEffect(() => {
    const generator = new PMREMGenerator(gl);
    const texture = generator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = texture;
    scene.environmentIntensity = 0.5;
    invalidate();
    return () => {
      scene.environment = null;
      texture.dispose();
      generator.dispose();
    };
  }, [gl, scene, invalidate]);
  return (
    <>
      <primitive object={background} attach="background" />
      <fog attach="fog" args={[HORIZON, size * 3.5, size * 11]} />
    </>
  );
}

function Lights({ size }: { size: number }) {
  return (
    <>
      <hemisphereLight args={["#c3cddd", "#3a3226", 1]} />
      <directionalLight
        key={size}
        position={[size * 0.75, size * 1.15, size * 0.85]}
        intensity={3}
        color="#ffe6c2"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-normalBias={0.04}
        shadow-bias={-0.0004}
        shadow-camera-left={-size}
        shadow-camera-right={size}
        shadow-camera-top={size}
        shadow-camera-bottom={-size}
        shadow-camera-far={size * 4}
      />
      <directionalLight position={[-size, size * 0.6, -size * 0.6]} intensity={0.7} color="#93a9cc" />
    </>
  );
}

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
  const { roof, walls, drawnRoof, yardFence } = model;
  const { house: { wallHeight, overhang, sheets, fence }, materials, trims } = settings;
  const { hex } = colorOf(materials.roof.ral);
  const surfaces = useMemo(() => drawnRoof.map(({ surface }) => surface), [drawnRoof]);
  const level = eaveLevel(roof, wallHeight);
  const cornice = trimAt(trims, "cornice");
  const flashing = trimAt(trims, "eave");
  const isOpen = showFrame || laid !== null;

  return (
    <>
      <WallsModel model={model} settings={settings} />
      <Ceiling walls={walls} level={wallHeight - 0.03} />
      <group position={[0, level, 0]}>
        {(!showFrame || laid !== null) && <Sheets panels={drawnRoof} material={materials.roof} working={sheets.roof.working} isOpen={laid !== null} laid={laid} />}
        {!isOpen && <Underlay surfaces={surfaces} />}
        {!isOpen && <RoofEdges roof={roof} hex={hex} trims={trims} />}
        {isOpen && <RoofFrame surfaces={surfaces} />}
        <Eaves roof={roof} hex={hex} trims={trims} />
      </group>
      {cornice && <Cornice walls={walls} chosen={cornice} overhang={overhang} top={level - 0.03 - (flashing ? flashing.height / 100 : 0)} />}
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
    <Canvas shadows="percentage" frameloop="demand" dpr={[1, 2]} camera={{ fov: FOV }} gl={{ antialias: true }} role="img" aria-label="Uyning 3D modeli tanlangan tom, devor va ranglar bilan">
      <Surroundings size={size} />
      <Lights size={size * 1.6} />
      <group position={[-center[0], 0, -center[1]]}><HouseModel plan={plan} {...house} /></group>
      <Camera shotAt={(aspect) => shotOf(view, aspect, center, size, top, corner, eave)} shotKey={view} spinning={spinning} onTouch={onTouch} />
    </Canvas>
  );
}
