"use client";

import { type KeyboardEvent, type PointerEvent, useId, useState } from "react";
import { cn } from "@/lib/cn";
import { useElementWidth } from "@/lib/use-element-width";
import type { Arch } from "../calc/arches";
import { contains, type Point, type Polygon } from "../calc/polygon";
import { type Roof, wallAt } from "../calc/roof";
import { snapPoint } from "./plan";
import type { PlanState } from "./use-plan";

type Props = {
  state: PlanState;
  /** Chizilayotganda null */
  roof: Roof | null;
  arches: Arch[];
  onSelect: (wall: number | null) => void;
  onTap: (point: Point) => void;
  onClose: () => void;
};

const centimetres = ([a, b]: [Point, Point]) => Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) * 100);
/** Boshlang'ich nuqtaga shuncha piksel yaqin bosilsa, reja yopiladi */
const CLOSE_RADIUS = 26;

export function PlanDrawing({ state: { plan, frame, selected }, roof, arches, onSelect, onTap, onClose }: Props) {
  const { ref, width } = useElementWidth<HTMLDivElement>(380);
  const [pointer, setPointer] = useState<Point | null>(null);
  const gridId = useId();
  const { points, closed } = plan;
  const scale = width / frame.span;
  const toScreen = ([x, y]: Point): Point => [(x - frame.x) * scale, (y - frame.y) * scale];
  const cell = scale * (scale < 0.8 ? 100 : scale < 8 ? 10 : 1);
  const [gridX, gridY] = toScreen([0, 0]);
  const walls = points.slice(closed ? 0 : 1).map((_, index) => wallAt(points, index));
  const next = !closed && pointer ? snapPoint(points, pointer) : null;

  const read = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return [event.clientX - box.left, event.clientY - box.top] as Point;
  };
  const toMetres = ([x, y]: Point): Point => [x / scale + frame.x, y / scale + frame.y];

  function tap(at: Point) {
    if (closed) return onSelect(null);
    const [startX, startY] = points.length > 2 ? toScreen(points[0]) : [-1e4, -1e4];
    if (Math.hypot(at[0] - startX, at[1] - startY) < CLOSE_RADIUS) onClose();
    else onTap(toMetres(at));
  }

  return (
    <div ref={ref} className="aspect-square w-full overflow-hidden rounded-md border border-line bg-black">
      <svg
        width={width}
        height={width}
        role="group"
        aria-label="Uy rejasi, o'lchamlar santimetrda"
        className={cn("block touch-manipulation select-none", !closed && "cursor-crosshair")}
        onPointerMove={(event) => event.pointerType === "mouse" && !closed && setPointer(toMetres(read(event)))}
        onPointerLeave={() => setPointer(null)}
        onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          tap([event.clientX - box.left, event.clientY - box.top]);
        }}
      >
        <defs>
          <pattern id={gridId} width={cell} height={cell} x={gridX} y={gridY} patternUnits="userSpaceOnUse">
            <path d={`M${cell} 0H0V${cell}`} fill="none" className="stroke-line/70" />
          </pattern>
        </defs>
        <rect width={width} height={width} fill={`url(#${gridId})`} />
        {closed && <polygon points={points.map(toScreen).join(" ")} className="fill-gold/10" />}
        {closed && roof?.edges.map(({ a, b }, index) => <Segment key={index} from={toScreen([a[0], a[2]])} to={toScreen([b[0], b[2]])} className="stroke-ink/35" />)}

        {walls.map((wall, index) => (
          <WallLine
            key={index}
            from={toScreen(wall[0])}
            to={toScreen(wall[1])}
            length={centimetres(wall)}
            outside={outsideOf(points, wall, closed)}
            isGable={plan.gables.includes(index)}
            isSelected={selected === index}
            onSelect={closed ? () => onSelect(index) : undefined}
          />
        ))}

        {closed && arches.map(({ spot, wall, along, width: size }) => {
          const [a, b] = wallAt(points, wall);
          const out = outsideOf(points, [a, b], closed);
          const share = along / Math.hypot(b[0] - a[0], b[1] - a[1]);
          const [x, y] = toScreen([a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share]);
          const radius = Math.max(6, (size / 2) * scale);
          // Yarim doira uy ichiga qaragan
          return <path key={spot} d={`M${-radius} 0A${radius} ${radius} 0 0 1 ${radius} 0Z`} transform={`translate(${x} ${y}) rotate(${(Math.atan2(-out[1], -out[0]) * 180) / Math.PI + 90})`} className="pointer-events-none fill-gold/45 stroke-gold-light" strokeWidth={1.5} />;
        })}

        {next && points.length > 0 && <Segment from={toScreen(points.at(-1)!)} to={toScreen(next)} className="stroke-gold/60" dashed />}
        {!closed && points.length > 0 && [points[0], points.at(-1)!].map((point, index) => {
          const [x, y] = toScreen(point);
          return <circle key={index} cx={x} cy={y} r={index ? 5 : 8} className={index ? "fill-ink" : "fill-gold"} />;
        })}
        {points.length === 0 && (
          <text x={width / 2} y={width / 2} textAnchor="middle" className="fill-muted">Birinchi burchakni bosing</text>
        )}
      </svg>
    </div>
  );
}

function Segment({ from, to, className, dashed }: { from: Point; to: Point; className: string; dashed?: boolean }) {
  return <line x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} className={className} strokeWidth={dashed ? 2 : 1} strokeDasharray={dashed ? "6 5" : undefined} />;
}

/** Devorning tashqi tomoni: uzunligi o'sha yerga yoziladi */
function outsideOf(points: Polygon, [a, b]: [Point, Point], closed: boolean): Point {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const side: Point = [(b[1] - a[1]) / length, -(b[0] - a[0]) / length];
  const isInside = closed && contains(points, (a[0] + b[0]) / 2 + side[0] * 0.05, (a[1] + b[1]) / 2 + side[1] * 0.05);
  return isInside ? [-side[0], -side[1]] : side;
}

type WallLineProps = { from: Point; to: Point; length: number; outside: Point; isGable: boolean; isSelected: boolean; onSelect?: () => void };

function WallLine({ from, to, length, outside, isGable, isSelected, onSelect }: WallLineProps) {
  const line = { x1: from[0], y1: from[1], x2: to[0], y2: to[1] };
  const [x, y] = [(from[0] + to[0]) / 2 + outside[0] * 12, (from[1] + to[1]) / 2 + outside[1] * 15];
  const anchor = Math.abs(outside[0]) < 0.5 ? "middle" : outside[0] > 0 ? "start" : "end";
  const button = onSelect && {
    role: "button", tabIndex: 0, "aria-pressed": isSelected, "aria-label": `Devor ${length} sm${isGable ? ", qiyaliksiz" : ""}`,
    onClick: (event: { stopPropagation: () => void }) => {
      event.stopPropagation();
      onSelect();
    },
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      onSelect();
    },
  };
  return (
    <g {...button} className={cn("group outline-none", onSelect && "cursor-pointer")}>
      {onSelect && <line {...line} stroke="transparent" strokeWidth={34} />}
      <line {...line} strokeWidth={16} strokeLinecap="round" className={cn("transition-colors group-focus-visible:stroke-gold/40", isSelected ? "stroke-gold/40" : "stroke-transparent", onSelect && "group-hover:stroke-gold/25")} />
      <line {...line} strokeWidth={isGable ? 7 : 3.5} strokeLinecap="round" className={isGable ? "stroke-gold" : "stroke-ink"} />
      <text x={x} y={y} textAnchor={anchor} dominantBaseline="central" className={cn("num text-small font-semibold [paint-order:stroke]", isSelected ? "fill-gold-light" : "fill-ink")} stroke="var(--color-black)" strokeWidth={5} strokeLinejoin="round">{length}</text>
    </g>
  );
}
