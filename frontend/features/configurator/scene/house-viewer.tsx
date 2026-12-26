"use client";

import { Layers, type LucideIcon, Play, Rotate3d, Square, ZoomIn } from "lucide-react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { type ReactNode, useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { SkeletonLoader } from "@/components/ui/states";
import { cn } from "@/lib/cn";
import { formatDecimal, formatNumber } from "@/lib/format";
import { sheetsOf } from "../project";
import type { SceneProps, View } from "./house-scene";

/** three.js og'ir, shuning uchun faqat shu sahifada va brauzerda yuklanadi */
const HouseScene = dynamic(() => import("./house-scene"), { ssr: false, loading: () => <SkeletonLoader className="size-full rounded-none" /> });

let supported: boolean | null = null;
const hasWebGL = () => (supported ??= document.createElement("canvas").getContext("webgl2") !== null);
const subscribe = () => () => {};

const STEP_MS = 350;
const LAYING_MS = 9000;

/** "Listlarni yopish": listlar birma-bir teriladi, ko'pi bilan 9 soniyada. Terilmayotganda null. */
function useLaying(total: number) {
  const [laid, setLaid] = useState<number | null>(null);
  const isRunning = laid !== null;
  useEffect(() => {
    if (!isRunning) return;
    const step = Math.min(STEP_MS, LAYING_MS / total);
    const started = performance.now();
    const timer = setInterval(() => {
      const count = Math.floor((performance.now() - started) / step);
      setLaid(count > total ? null : count);
    }, Math.max(step, 40));
    return () => clearInterval(timer);
  }, [isRunning, total]);
  return [laid, setLaid] as const;
}

type Props = Pick<SceneProps, "plan" | "model" | "settings" | "view"> & {
  onView: (view: View) => void;
  /** Yangi reja chizilyapti: eski uy ustida eslatma turadi */
  isDrawing: boolean;
  className?: string;
};

export function HouseViewer({ onView, isDrawing, className, ...house }: Props) {
  const { model, view } = house;
  const webgl = useSyncExternalStore(subscribe, hasWebGL, () => null);
  const [showFrame, setShowFrame] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const total = sheetsOf(model.panels.roof).length;
  const [laid, setLaid] = useLaying(total);
  const stopSpin = useCallback(() => setSpinning(false), []);
  const isLaying = laid !== null;

  return (
    <div className="panel flex flex-col overflow-hidden">
      <div className={cn("relative overflow-hidden bg-card", className)}>
        {webgl === null && <SkeletonLoader className="size-full rounded-none" />}
        {webgl === false && <Fallback />}
        {webgl && <HouseScene {...house} showFrame={showFrame} laid={laid} spinning={spinning} onTouch={stopSpin} />}
        <dl className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-2">
          <Chip label="Tom yuzasi">{formatDecimal(model.roof.area, 1)} m²</Chip>
          <Chip label="Tom balandligi">{formatNumber(Math.round(model.roof.height * 100))} sm</Chip>
          {isLaying && <Chip label="Qolgan listlar">{formatNumber(total - laid)}</Chip>}
        </dl>
        {isDrawing && (
          <div className="absolute inset-0 grid place-items-center bg-card/85 p-6 text-center">
            <p className="max-w-xs text-h3 font-semibold">Rejani yakunlang, yangi uy shu yerda chiqadi</p>
          </div>
        )}
      </div>
      {webgl && (
        <div className="grid grid-cols-4 divide-x divide-line border-t border-line">
          <Tool icon={ZoomIn} label="Karniz" isOn={view === "cornice"} onClick={() => onView(view === "cornice" ? "house" : "cornice")} />
          <Tool icon={isLaying ? Square : Play} label={isLaying ? "To'xtatish" : "Listlarni yopish"} isOn={isLaying} onClick={() => { setShowFrame(false); setLaid(isLaying ? null : 0); }} />
          <Tool icon={Layers} label="Stropila" isOn={showFrame && !isLaying} onClick={() => { setLaid(null); setShowFrame(isLaying || !showFrame); }} />
          <Tool icon={Rotate3d} label="Aylantirish" isOn={spinning} onClick={() => setSpinning(!spinning)} />
        </div>
      )}
    </div>
  );
}

function Chip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded-md border border-line bg-black/85 px-3 py-1.5">
      <dt className="text-small text-muted">{label}</dt>
      <dd className="figure text-h3 font-semibold text-gold-light">{children}</dd>
    </div>
  );
}

function Tool({ icon: Icon, label, isOn, onClick }: { icon: LucideIcon; label: string; isOn: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={isOn}
      onClick={onClick}
      className={cn("flex min-h-15 flex-col items-center justify-center gap-1 px-1 text-center text-small font-medium transition-colors sm:min-h-13 sm:flex-row sm:gap-2", isOn ? "bg-gold/10 text-gold-light" : "text-muted hover:bg-surface hover:text-ink")}
    >
      <Icon className="size-4.5 shrink-0" aria-hidden />
      {label}
    </button>
  );
}

function Fallback() {
  return (
    <>
      <Image src="/images/house-wide.webp" alt="Profnastil tomli uy" fill sizes="(min-width: 1024px) 65vw, 100vw" className="object-cover object-[70%_50%]" />
      <p className="absolute inset-x-4 bottom-4 rounded-md bg-black/85 px-4 py-3 text-center text-small">Brauzeringiz 3D ko'rinishni qo'llamaydi. Hisob va narx baribir ishlaydi.</p>
    </>
  );
}
