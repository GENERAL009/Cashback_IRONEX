"use client";

import { useMemo } from "react";
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Matrix4, PlaneGeometry, Quaternion, Vector3 } from "three";
import type { Polygon, Rectangle } from "../calc/polygon";
import type { Panel } from "../calc/sheets";
import { fenceLines, GATE, lineLength, yardOf } from "../calc/walls";
import type { Material } from "../project";
import { type Beam, Beams, Instances } from "./instances";
import { Matte, TRIM } from "./materials";
import { Sheets } from "./roof-model";
import { grass, paving, randomFrom } from "./textures";
import { useDisposable } from "./use-disposable";

/** Rasmi metrda yotadigan tekislik: hovli kattalashsa, plitkalar cho'zilmaydi */
function metricPlane(width: number, depth: number) {
  const geometry = new PlaneGeometry(width, depth);
  const uv = geometry.getAttribute("uv");
  for (let index = 0; index < uv.count; index++) uv.setXY(index, uv.getX(index) * width, uv.getY(index) * depth);
  return geometry;
}

function Paving({ area: [x0, y0, x1, y1], level }: { area: Rectangle; level: number }) {
  const [width, depth] = [x1 - x0, y1 - y0];
  const shape = useDisposable(() => metricPlane(width, depth), [width, depth]);
  const texture = useDisposable(paving, []);
  return (
    <mesh geometry={shape} rotation={[-Math.PI / 2, 0, 0]} position={[(x0 + x1) / 2, level, (y0 + y1) / 2]} receiveShadow>
      <meshStandardMaterial map={texture} bumpMap={texture} bumpScale={1.5} roughness={0.95} />
    </mesh>
  );
}

/** Hovli, unga kirish yo'li, atrofdagi yer va daraxtlar */
export function Yard({ plan }: { plan: Polygon }) {
  const yard = useMemo(() => yardOf(plan), [plan]);
  const [x0, y0, x1, y1] = yard;
  const middle = (x0 + x1) / 2;
  const reach = Math.max(x1 - x0, y1 - y0);
  const lawn = useDisposable(() => metricPlane(reach * 30, reach * 30), [reach]);
  const turf = useDisposable(grass, []);
  return (
    <>
      <mesh geometry={lawn} rotation={[-Math.PI / 2, 0, 0]} position={[middle, -0.03, (y0 + y1) / 2]} receiveShadow>
        <meshStandardMaterial map={turf} roughness={1} />
      </mesh>
      <Paving area={yard} level={0} />
      <Paving area={[middle - GATE / 2, y1, middle + GATE / 2, y1 + reach]} level={-0.005} />
      <Trees yard={yard} />
    </>
  );
}

const TREES = 11;
const CROWN: [number, number, number, number][] = [[0, 2.5, 0, 1.15], [0.7, 2.9, 0.2, 0.85], [-0.6, 2.8, 0.45, 0.8], [0.1, 3.4, -0.4, 0.8]];

/** Bargning orqasi ham old tomonidek yoritiladi: aks holda yarmi qop-qora chiqadi */
const LeafMaterial = () => <meshLambertMaterial vertexColors side={DoubleSide} onBeforeCompile={(shader) => {
  shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;");
}} />;

const LEAVES = 1100;

/** Daraxt toji: shar atrofiga sochilgan barglar, ichkaridagilari to'qroq. Yorug'lik butun tojga silliq tushadi. */
function foliage() {
  const random = randomFrom(61);
  const [positions, normals, colors]: number[][] = [[], [], []];
  const [dark, light] = [new Color("#27391d"), new Color("#6f8a43")];
  for (let index = 0; index < LEAVES; index++) {
    const height = random() * 2 - 1;
    const angle = random() * 2 * Math.PI;
    const ring = Math.sqrt(1 - height * height);
    const out = new Vector3(ring * Math.cos(angle), height, ring * Math.sin(angle));
    const depth = 0.62 + 0.42 * Math.sqrt(random());
    const center = out.clone().multiplyScalar(depth);
    const along = new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
    const side = along.clone().cross(new Vector3(random() - 0.5, random() - 0.5, random() - 0.5)).normalize();
    const size = 0.09 + random() * 0.07;
    const corners = [[-1, 0], [0, -0.5], [1, 0], [0, 0.5]].map(([x, y]) => center.clone().addScaledVector(along, x * size).addScaledVector(side, y * size));
    const color = dark.clone().lerp(light, Math.min(1, Math.max(0, (depth - 0.62) * 1.7 + height * 0.2 + (random() - 0.5) * 0.45)));
    for (const corner of [0, 1, 2, 0, 2, 3]) {
      positions.push(...corners[corner].toArray());
      normals.push(...out.toArray());
      colors.push(...color.toArray());
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return geometry;
}

/** Daraxtlar har safar bir xil joyda, hovlidan tashqarida. Boshlang'ich kamera tomoni ochiq: uyni to'smaydi. */
function Trees({ yard: [x0, y0, x1, y1] }: { yard: Rectangle }) {
  const leaves = useDisposable(foliage, []);
  const { trunks, crowns } = useMemo(() => {
    const [cx, cy, halfWidth, halfDepth] = [(x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2];
    const spots = Array.from({ length: TREES }, (_, index) => {
      const angle = Math.PI * (0.72 + (1.12 * index) / (TREES - 1)) + ((index * 7) % 5) * 0.03;
      const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
      const edge = Math.min(halfWidth / Math.max(Math.abs(dx), 1e-6), halfDepth / Math.max(Math.abs(dy), 1e-6));
      const distance = edge + 2.5 + ((index * 5) % 9) * 0.6;
      return { x: cx + dx * distance, y: cy + dy * distance, scale: 0.9 + (index % 4) * 0.2 };
    });
    const place = (x: number, height: number, y: number, scale: number, turn = 0) =>
      new Matrix4().compose(new Vector3(x, height, y), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn * 1.7), new Vector3(scale, scale, scale));
    return {
      trunks: spots.map(({ x, y, scale }) => place(x, 0.9 * scale, y, scale)),
      crowns: spots.flatMap(({ x, y, scale }, index) => CROWN.map(([dx, height, dy, size], part) => place(x + dx * scale, height * scale, y + dy * scale, size * scale, index + part))),
    };
  }, [x0, y0, x1, y1]);

  return (
    <>
      <Instances matrices={trunks}><cylinderGeometry args={[0.1, 0.19, 1.9, 10]} /><Matte color="#6a5442" /></Instances>
      <Instances matrices={crowns}><primitive object={leaves} attach="geometry" /><LeafMaterial /></Instances>
      <Instances matrices={crowns}><icosahedronGeometry args={[0.66, 2]} /><Matte color="#22321a" /></Instances>
    </>
  );
}

const POST_STEP = 2.5;

/** Panjara listlari, ustunlari va ko'ndalang quvurlari */
export function Fence({ plan, panels, material, working, height }: { plan: Polygon; panels: Panel[]; material: Material; working: number; height: number }) {
  const { posts, rails } = useMemo(() => {
    const lines = fenceLines(plan);
    return {
      posts: lines.flatMap((line): Beam[] => {
        const count = Math.max(1, Math.round(lineLength(line) / POST_STEP));
        return Array.from({ length: count + 1 }, (_, index) => {
          const [x, y] = ([0, 1] as const).map((axis) => line.a[axis] + ((line.b[axis] - line.a[axis]) * index) / count);
          return { a: [x, 0, y], b: [x, height + 0.2, y] };
        });
      }),
      rails: lines.flatMap(({ a, b, outward }): Beam[] => [0.4, height - 0.2].map((level) => {
        const [x, y] = [-outward[0] * 0.04, -outward[1] * 0.04];
        return { a: [a[0] + x, level, a[1] + y], b: [b[0] + x, level, b[1] + y] };
      })),
    };
  }, [plan, height]);
  return (
    <>
      <Sheets panels={panels} material={material} working={working} isOpen />
      <Beams beams={posts} width={0.1}><meshStandardMaterial color={TRIM} metalness={0.6} roughness={0.45} /></Beams>
      <Beams beams={rails} width={0.05}><meshStandardMaterial color={TRIM} metalness={0.6} roughness={0.45} /></Beams>
    </>
  );
}
