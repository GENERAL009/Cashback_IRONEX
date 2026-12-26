import { useId } from "react";
import type { Point, Polygon } from "../calc/polygon";
import { CORNICE_HEX, shade } from "../shade";
import type { Trim, TrimDecor } from "../trims";

/** Uzunasiga cho'zilgan bo'lakning ko'rinishi: orqaga va yuqoriga */
const [DX, DY] = [58, -30];
const limit = (value: number) => Math.min(0.5, Math.max(-0.45, value));
/** Server va brauzer sinusning oxirgi raqamini har xil chiqaradi, shuning uchun yaxlitlanadi */
const round = ([x, y]: Point): Point => [Math.round(x * 10) / 10, Math.round(y * 10) / 10];

/** Detal kesimi hajmli bo'lak ko'rinishida. Karnizlar oq, qolgani tom rangida. */
export function TrimPicture({ trim, hex }: { trim: Trim; hex: string }) {
  const glow = useId();
  const isCornice = trim.place === "cornice";
  const color = isCornice ? CORNICE_HEX : hex;
  const outline: Polygon = isCornice
    ? [[0, 0] as Point, ...trim.section].map(([out, down]) => round([72 - 66 * out, 12 + 74 * down]))
    : trim.section.map(([x, y]) => round([x * 0.9 + 6, y * 0.9 + 36]));

  const faces = outline.slice(1).map(([bx, by], index) => {
    const [ax, ay] = outline[index];
    const angle = Math.atan2(by - ay, bx - ax);
    const light = isCornice ? 0.45 * Math.sin(angle - 2.2) : 0.28 - 0.6 * Math.abs(Math.abs(angle / Math.PI) - 0.15);
    const fill = shade(color, limit(light));
    const back = [[bx + DX, by + DY], [ax + DX, ay + DY]] as Polygon;
    return <polygon key={index} points={[[ax, ay], [bx, by], ...back.map(round)].join(" ")} fill={fill} stroke={fill} strokeWidth={0.8} />;
  }).reverse();

  return (
    <svg viewBox={`0 ${isCornice ? -24 : 0} 160 116`} className="block w-full" aria-hidden>
      <defs>
        <radialGradient id={glow} cx=".35" cy=".3"><stop stopColor="#fff" /><stop offset="1" stopColor="#a8a297" /></radialGradient>
      </defs>
      {faces}
      <polyline points={outline.join(" ")} fill="none" stroke={shade(color, isCornice ? -0.45 : 0.45)} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      {trim.decor && <Decor kind={trim.decor} fill={`url(#${glow})`} />}
    </svg>
  );
}

function Decor({ kind, fill }: { kind: TrimDecor; fill: string }) {
  const count = kind === "brackets" ? 5 : 9;
  return Array.from({ length: count }, (_, index) => {
    const share = (index + 0.5) / count;
    const [x, y] = [DX * share, DY * share];
    if (kind === "teeth") return <path key={index} d={`M${52 + x} ${48 + y}l4-2v16l-4 2z`} fill="#fff" stroke="#8a867e" strokeWidth={0.6} />;
    if (kind === "beads") return <circle key={index} cx={51 + x} cy={59 + y} r={3.6} fill={fill} />;
    return <path key={index} d={`M${16 + x} ${36 + y}h9q30 2 33 26q-4 12-10 4q-2-18-32-22z`} fill={fill} stroke="#77736a" strokeWidth={0.9} />;
  });
}
