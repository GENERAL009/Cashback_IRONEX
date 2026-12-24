"use client";

import { ArrowLeft, Rotate3d } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Logo } from "@/components/brand/logo";
import { DemoNotice } from "@/components/layout/demo-notice";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { Tabs } from "@/components/ui/tabs";
import { formatNumber } from "@/lib/format";
import { DEFAULT_CONFIG, estimate, type HouseConfig, PARTS, type PartConfig, type PartKey, partPrice } from "./catalog";
import { HouseViewer } from "./house-viewer";
import { PartOptions } from "./part-options";
import { RequestModal } from "./request-modal";

const PART_KEYS = Object.keys(PARTS) as PartKey[];

export function Configurator() {
  const [config, setConfig] = useState<HouseConfig>(DEFAULT_CONFIG);
  const [part, setPart] = useState<PartKey>("roof");
  const [requesting, setRequesting] = useState(false);
  const total = estimate(config);

  const change = (changes: Partial<PartConfig>) => setConfig({ ...config, [part]: { ...config[part], ...changes } });

  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh lg:min-h-[44rem]">
      <DemoNotice />
      <header className="flex h-18 shrink-0 items-center gap-2 border-b border-line px-4 sm:px-6">
        <Link href="/" aria-label="Bosh sahifa" className="-ml-2 grid size-11 place-items-center rounded-md hover:bg-surface hover:text-gold"><ArrowLeft className="size-5.5" /></Link>
        <span className="hidden sm:block"><Logo /></span>
        <h1 className="whitespace-nowrap text-h3 font-semibold sm:ml-auto">3D konfigurator</h1>
        <span className="ml-auto sm:ml-0"><StatusBadge tone="gold">Sinov</StatusBadge></span>
      </header>

      <main className="grid flex-1 lg:min-h-0 lg:grid-cols-[1fr_26rem]">
        <div className="relative h-[46dvh] min-h-72 overflow-hidden border-b border-line bg-card lg:h-auto lg:border-b-0 lg:border-r">
          <HouseViewer config={config} part={part} />
          <p className="pointer-events-none absolute bottom-3 left-4 flex items-center gap-2 text-small text-muted"><Rotate3d className="size-4.5 text-gold" aria-hidden />Aylantirish uchun suring</p>
        </div>

        <div className="flex flex-col lg:min-h-0">
          <div className="flex-1 p-4 sm:p-5 lg:overflow-y-auto">
            <Tabs fill label="Uy qismi" value={part} onChange={setPart} tabs={PART_KEYS.map((key) => ({ key, label: PARTS[key] }))}>
              <PartOptions key={part} part={part} config={config[part]} onChange={change} />
            </Tabs>
          </div>
          <section aria-label="Taxminiy narx" className="sticky bottom-0 border-t border-line bg-card p-4 sm:p-5 lg:static">
            <ul className="mb-3 hidden space-y-1 text-small text-muted sm:block">
              {PART_KEYS.map((key) => (
                <li key={key} className="flex justify-between gap-3"><span>{PARTS[key]}</span><span className="num">{config[key].included ? `${formatNumber(partPrice(config[key]))} so'm` : "Qo'shilmagan"}</span></li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p aria-live="polite">
                <span className="block text-small text-muted">Taxminiy narx</span>
                <strong className="figure text-h2 text-gold-light">{formatNumber(total)}</strong> so'm
              </p>
              <Button size="lg" disabled={total === 0} onClick={() => setRequesting(true)}>Zakaz qoldirish</Button>
            </div>
          </section>
        </div>
      </main>
      {requesting && <RequestModal config={config} onClose={() => setRequesting(false)} />}
    </div>
  );
}
