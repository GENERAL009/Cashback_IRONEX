"use client";

import { useMemo } from "react";
import { CanvasTexture, Matrix4, Quaternion, RepeatWrapping, SRGBColorSpace, Vector3 } from "three";
import type { Polygon, Rectangle } from "../calc/polygon";
import type { Panel } from "../calc/sheets";
import { fenceLines, GATE, lineLength, yardOf } from "../calc/walls";
import type { Material } from "../project";
import { type Beam, Beams, Instances } from "./instances";
import { Matte, TRIM } from "./materials";
import { Sheets } from "./roof-model";
import { useDisposable } from "./use-disposable";

const TILE = 2;

/** Hovliga yotqizilgan tosh plitkalar */
function paving([width, depth]: [number, number]) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#222224";
  context.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 4; row++) {
    for (let column = 0; column < 4; column++) {
      context.fillStyle = ["#3a3a3c", "#3e3e40", "#363638"][(row * 3 + column * 5) % 3];
      context.fillRect(((column * 64 + (row % 2) * 32) % 256) + 1, row * 64 + 1, 62, 62);
      if (row % 2 && column === 3) context.fillRect(0, row * 64 + 1, 31, 62);
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(width / TILE, depth / TILE);
  texture.anisotropy = 8;
  return texture;
}

function Paving({ area: [x0, y0, x1, y1], level }: { area: Rectangle; level: number }) {
  const [width, depth] = [x1 - x0, y1 - y0];
  const texture = useDisposable(() => paving([width, depth]), [width, depth]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(x0 + x1) / 2, level, (y0 + y1) / 2]} receiveShadow>
      <planeGeometry args={[width, depth]} />
      <meshStandardMaterial map={texture} roughness={0.95} />
    </mesh>
  );
}

/** Hovli, unga kirish yo'li, atrofdagi yer va daraxtlar */
export function Yard({ plan }: { plan: Polygon }) {
  const yard = useMemo(() => yardOf(plan), [plan]);
  const [x0, y0, x1, y1] = yard;
  const middle = (x0 + x1) / 2;
  const reach = Math.max(x1 - x0, y1 - y0);
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[middle, -0.02, (y0 + y1) / 2]} receiveShadow>
        <circleGeometry args={[reach * 12, 64]} />
        <meshStandardMaterial color="#1d231a" roughness={1} />
      </mesh>
      <Paving area={yard} level={0} />
      <Paving area={[middle - GATE / 2, y1, middle + GATE / 2, y1 + reach]} level={-0.005} />
      <Trees yard={yard} />
    </>
  );
}

const TREES = 11;
const CROWN: [number, number, number, number][] = [[0, 2.5, 0, 1.15], [0.7, 2.9, 0.2, 0.85], [-0.6, 2.8, 0.45, 0.8], [0.1, 3.4, -0.4, 0.8]];

/** Daraxtlar har safar bir xil joyda, hovlidan tashqarida. Boshlang'ich kamera tomoni ochiq: uyni to'smaydi. */
function Trees({ yard: [x0, y0, x1, y1] }: { yard: Rectangle }) {
  const { trunks, crowns } = useMemo(() => {
    const [cx, cy, halfWidth, halfDepth] = [(x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2];
    const spots = Array.from({ length: TREES }, (_, index) => {
      const angle = Math.PI * (0.72 + (1.12 * index) / (TREES - 1)) + ((index * 7) % 5) * 0.03;
      const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
      const edge = Math.min(halfWidth / Math.max(Math.abs(dx), 1e-6), halfDepth / Math.max(Math.abs(dy), 1e-6));
      const distance = edge + 2.5 + ((index * 5) % 9) * 0.6;
      return { x: cx + dx * distance, y: cy + dy * distance, scale: 0.9 + (index % 4) * 0.2 };
    });
    const place = (x: number, height: number, y: number, scale: number) =>
      new Matrix4().compose(new Vector3(x, height, y), new Quaternion(), new Vector3(scale, scale, scale));
    return {
      trunks: spots.map(({ x, y, scale }) => place(x, 0.9 * scale, y, scale)),
      crowns: spots.flatMap(({ x, y, scale }) => CROWN.map(([dx, height, dy, size]) => place(x + dx * scale, height * scale, y + dy * scale, size * scale))),
    };
  }, [x0, y0, x1, y1]);

  return (
    <>
      <Instances matrices={trunks}><cylinderGeometry args={[0.13, 0.2, 1.8, 10]} /><Matte color="#3a2d22" /></Instances>
      <Instances matrices={crowns}><icosahedronGeometry args={[1, 3]} /><Matte color="#2c3d25" /></Instances>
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
