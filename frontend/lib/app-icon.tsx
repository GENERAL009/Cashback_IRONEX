import { ImageResponse } from "next/og";
import { MARK } from "@/components/brand/logo";

/** Bosh ekrandagi belgi, app/icon.svg bilan bir xil. `scale` belgining kattaligi, `radius` burchak, 64 lik maydonda. */
export function appIcon(size: number, scale: number, radius: number) {
  const offset = (side: number) => 32 - (side / 2) * scale;
  return new ImageResponse(
    <svg width={size} height={size} viewBox="0 0 64 64">
      <rect width="64" height="64" rx={radius} fill="#fecd44" />
      <path transform={`translate(${offset(55.4)} ${offset(55)}) scale(${scale})`} d={MARK} />
    </svg>,
    { width: size, height: size },
  );
}
