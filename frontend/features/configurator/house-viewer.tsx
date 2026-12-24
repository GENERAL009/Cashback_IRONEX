"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useSyncExternalStore } from "react";
import { SkeletonLoader } from "@/components/ui/states";
import type { HouseConfig, PartKey } from "./catalog";

/** three.js og'ir, shuning uchun faqat shu sahifada va brauzerda yuklanadi */
const HouseScene = dynamic(() => import("./house-scene"), { ssr: false, loading: () => <SkeletonLoader className="size-full rounded-none" /> });

let supported: boolean | null = null;
const hasWebGL = () => (supported ??= document.createElement("canvas").getContext("webgl2") !== null);
const subscribe = () => () => {};

export function HouseViewer({ config, part }: { config: HouseConfig; part: PartKey }) {
  const webgl = useSyncExternalStore(subscribe, hasWebGL, () => null);
  if (webgl === null) return <SkeletonLoader className="size-full rounded-none" />;
  if (!webgl) {
    return (
      <>
        <Image src="/images/house-wide.webp" alt="Profnastil tomli uy" fill sizes="(min-width: 1024px) 65vw, 100vw" className="object-cover object-[70%_50%]" />
        <p className="absolute inset-x-4 top-4 rounded-md bg-black/85 px-4 py-3 text-center text-small">Brauzeringiz 3D ko'rinishni qo'llamaydi. Rang va narxni baribir tanlashingiz mumkin.</p>
      </>
    );
  }
  return <HouseScene config={config} part={part} />;
}
