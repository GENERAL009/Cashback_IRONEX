import { useId } from "react";
import type { RouletteSegment } from "@/lib/domain/types";

const CENTER = 200;
const FACE_RADIUS = 164;
const RIDGES = 44;
export const SPIN_MS = 5200;

function point(radius: number, degrees: number) {
  const angle = ((degrees - 90) * Math.PI) / 180;
  // Server va brauzer bir xil satr chiqarishi uchun yaxlitlanadi
  return `${(CENTER + radius * Math.cos(angle)).toFixed(2)} ${(CENTER + radius * Math.sin(angle)).toFixed(2)}`;
}

/** Profnastil kabi trapetsiya tishli gardish */
const RIM = `M${Array.from({ length: RIDGES }, (_, index) => {
  const step = 360 / RIDGES;
  const start = index * step;
  return [point(184, start), point(184, start + step * 0.3), point(195, start + step * 0.45), point(195, start + step * 0.85)].join("L");
}).join("L")}Z`;

function slice(index: number, count: number) {
  const size = 360 / count;
  return `M${CENTER} ${CENTER}L${point(FACE_RADIUS, (index - 0.5) * size)}A${FACE_RADIUS} ${FACE_RADIUS} 0 0 1 ${point(FACE_RADIUS, (index + 0.5) * size)}Z`;
}

/** Tanlangan sektor ko'rsatkich ostida to'xtaydigan burchak. Har doim oldinga aylanadi. */
export function rotationFor(index: number, count: number, from: number) {
  const target = (360 - (index * 360) / count) % 360;
  const forward = (target - (from % 360) + 360) % 360;
  return from + 360 * 6 + forward;
}

type Props = { segments: RouletteSegment[]; rotation?: number; winner?: string; className?: string };

export function PrizeWheel({ segments, rotation = 0, winner, className }: Props) {
  const id = useId();
  const count = segments.length;
  return (
    <svg viewBox="0 0 400 412" className={className} role="img" aria-label={`Sovrinlar: ${segments.map((segment) => segment.label).join(", ")}`}>
      <defs>
        <linearGradient id={`${id}-steel`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#eceef1" /><stop offset=".3" stopColor="#8b9097" /><stop offset=".5" stopColor="#d5d8dc" />
          <stop offset=".72" stopColor="#6c7178" /><stop offset="1" stopColor="#b9bdc3" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6dc85" /><stop offset=".5" stopColor="#d4af37" /><stop offset="1" stopColor="#8f6c17" />
        </linearGradient>
        <radialGradient id={`${id}-shade`}>
          <stop offset=".55" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".5" />
        </radialGradient>
      </defs>
      <g transform="translate(0 12)">
        <g style={{ transform: `rotate(${rotation}deg)`, transformOrigin: "200px 200px", transition: `transform ${SPIN_MS}ms cubic-bezier(.12,.7,.1,1)` }}>
          <path d={RIM} fill={`url(#${id}-steel)`} stroke="#4a4d55" strokeWidth="1" />
          <circle cx={CENTER} cy={CENTER} r="175" fill="#1b1d21" stroke="#eceef1" strokeOpacity=".55" strokeWidth="1.5" />
          <circle cx={CENTER} cy={CENTER} r="168.5" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="4" />
          {segments.map((segment, index) => (
            <path key={segment.id} d={slice(index, count)} fill={winner === segment.id ? `url(#${id}-gold)` : index % 2 ? "#17191c" : "#34373d"} stroke="#0b0a0c" strokeWidth="2" />
          ))}
          <circle cx={CENTER} cy={CENTER} r={FACE_RADIUS} fill={`url(#${id}-shade)`} />
          {segments.map((segment, index) => {
            const [first, ...rest] = segment.label.startsWith("Yana") ? ["Yana", segment.label.slice(5)] : [segment.label];
            return (
              <text key={segment.id} transform={`rotate(${(index * 360) / count} 200 200)`} x="200" textAnchor="middle" fontWeight="700" fontSize="21" fill={winner === segment.id ? "#17130a" : "#f5f5f2"}>
                <tspan x="200" y={rest.length ? 80 : 90}>{first}</tspan>
                {rest.map((line) => <tspan key={line} x="200" dy="25">{line}</tspan>)}
              </text>
            );
          })}
          {segments.map((segment, index) => {
            const [x, y] = point(168.5, ((index + 0.5) * 360) / count).split(" ");
            return <circle key={segment.id} cx={x} cy={y} r="4.5" fill="#eceef1" stroke="#4a4d55" />;
          })}
          <circle cx={CENTER} cy={CENTER} r="50" fill="#0b0a0c" stroke={`url(#${id}-steel)`} strokeWidth="4" />
          <image href="/images/coin.webp" x="154" y="154" width="92" height="92" />
        </g>
        <path d="M181 -10H219L203 34Q200 40 197 34Z" fill={`url(#${id}-gold)`} stroke="#0b0a0c" strokeWidth="2" />
        <circle cx="200" cy="2" r="3.5" fill="#0b0a0c" fillOpacity=".6" />
      </g>
    </svg>
  );
}
