import type { Point, Polygon } from "../calc/polygon";
import { isLight, shade } from "../shade";
import type { Trim } from "../trims";

/** Uzunasiga cho'zilgan bo'lakning ko'rinishi: orqaga va yuqoriga */
const [DX, DY] = [58, -30];
const limit = (value: number) => Math.min(0.5, Math.max(-0.45, value));
/** Server va brauzer sinusning oxirgi raqamini har xil chiqaradi, shuning uchun yaxlitlanadi */
const round = ([x, y]: Point): Point => [Math.round(x * 10) / 10, Math.round(y * 10) / 10];

/** Detal kesimi hajmli bo'lak ko'rinishida, tom rangida. */
export function TrimPicture({ trim, hex }: { trim: Trim; hex: string }) {
  const isCornice = trim.place === "cornice";
  const light = isLight(hex);
  // Chiqishi ma'lum karniz o'z nisbatida chiziladi
  const wide = trim.depth ? (74 * trim.depth) / trim.height : 66;
  const outline: Polygon = isCornice
    ? trim.section.map(([out, down]) => round([6 + wide * (1 - out), 12 + 74 * down]))
    : trim.section.map(([x, y]) => round([x * 0.9 + 6, y * 0.9 + 36]));

  const faces = outline.slice(1).map(([bx, by], index) => {
    const [ax, ay] = outline[index];
    const angle = Math.atan2(by - ay, bx - ax);
    const tone = isCornice ? 0.24 + 0.13 * Math.sin(angle - 2.2) : 0.28 - 0.6 * Math.abs(Math.abs(angle / Math.PI) - 0.15);
    const fill = shade(hex, limit(light ? tone - 0.3 : tone));
    const back = [[bx + DX, by + DY], [ax + DX, ay + DY]] as Polygon;
    return <polygon key={index} points={[[ax, ay], [bx, by], ...back.map(round)].join(" ")} fill={fill} stroke={fill} strokeWidth={0.8} />;
  }).reverse();

  return (
    <svg viewBox={`0 ${isCornice ? -24 : 0} 160 116`} className="block w-full" aria-hidden>
      {faces}
      <polyline points={outline.join(" ")} fill="none" stroke={shade(hex, light ? -0.6 : 0.45)} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
