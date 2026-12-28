import type { Point, Polygon } from "../calc/polygon";
import { CORNICE_HEX, shade } from "../shade";
import type { Trim } from "../trims";

/** Uzunasiga cho'zilgan bo'lakning ko'rinishi: orqaga va yuqoriga */
const [DX, DY] = [58, -30];
const limit = (value: number) => Math.min(0.5, Math.max(-0.45, value));
/** Server va brauzer sinusning oxirgi raqamini har xil chiqaradi, shuning uchun yaxlitlanadi */
const round = ([x, y]: Point): Point => [Math.round(x * 10) / 10, Math.round(y * 10) / 10];

/** Detal kesimi hajmli bo'lak ko'rinishida. Karnizlar oq, qolgani tom rangida. */
export function TrimPicture({ trim, hex }: { trim: Trim; hex: string }) {
  const isCornice = trim.place === "cornice";
  const color = isCornice && !trim.isMetal ? CORNICE_HEX : hex;
  // Tunuka karniz o'z nisbatida chiziladi: chiqishi balandligidan ancha kichik
  const wide = trim.isMetal && trim.depth ? (74 * trim.depth) / trim.height : 0;
  const outline: Polygon = wide > 0
    ? trim.section.map(([out, down]) => round([12 + wide - wide * out, 12 + 74 * down]))
    : isCornice
    ? [[0, 0] as Point, ...trim.section].map(([out, down]) => round([72 - 66 * out, 12 + 74 * down]))
    : trim.section.map(([x, y]) => round([x * 0.9 + 6, y * 0.9 + 36]));

  const faces = outline.slice(1).map(([bx, by], index) => {
    const [ax, ay] = outline[index];
    const angle = Math.atan2(by - ay, bx - ax);
    const light = isCornice ? (trim.isMetal ? 0.3 : 0.45) * Math.sin(angle - 2.2) : 0.28 - 0.6 * Math.abs(Math.abs(angle / Math.PI) - 0.15);
    const fill = shade(color, limit(light));
    const back = [[bx + DX, by + DY], [ax + DX, ay + DY]] as Polygon;
    return <polygon key={index} points={[[ax, ay], [bx, by], ...back.map(round)].join(" ")} fill={fill} stroke={fill} strokeWidth={0.8} />;
  }).reverse();

  return (
    <svg viewBox={`0 ${isCornice ? -24 : 0} 160 116`} className="block w-full" aria-hidden>
      {faces}
      <polyline points={outline.join(" ")} fill="none" stroke={shade(color, isCornice && !trim.isMetal ? -0.45 : 0.45)} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
