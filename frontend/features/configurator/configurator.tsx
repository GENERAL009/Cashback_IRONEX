"use client";

import { ArrowLeft, Calculator } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDecimal, formatNumber } from "@/lib/format";
import { runningMetres } from "./calc/sheets";
import { CutList } from "./panels/cut-list";
import { EstimateCard } from "./panels/estimate-card";
import { MaterialOptions } from "./panels/material-options";
import { RoofOptions } from "./panels/roof-options";
import { SizeOptions } from "./panels/size-options";
import { TrimCatalog } from "./panels/trim-catalog";
import { PlanEditor } from "./plan/plan-editor";
import { usePlan } from "./plan/use-plan";
import { autoFenceLength, buildModel, estimate, sheetsOf, windowsIn } from "./project";
import { RequestModal } from "./request-modal";
import type { View } from "./scene/house-scene";
import { HouseViewer } from "./scene/house-viewer";
import { useSettings } from "./use-settings";

export function Configurator() {
  const [state, dispatch] = usePlan();
  const { settings, change, changeHouse, changeMaterial, changePrice } = useSettings();
  const [view, setView] = useState<View>("house");
  const [requesting, setRequesting] = useState(false);

  const { plan, house } = state;
  // Surgich surilayotganda oyna qotib qolmasin: og'ir hisob biroz ortda yuradi
  const shape = useDeferredValue(settings.house);
  const model = useMemo(() => buildModel(house, shape), [house, shape]);
  const result = useMemo(() => estimate(model, settings), [model, settings]);
  const sheets = useMemo(() => sheetsOf(model.panels.roof), [model]);
  const project = { plan: house, model, settings, estimate: result };

  const price = (
    <>
      <p aria-live="polite" className="min-w-0">
        <span className="block text-small text-muted">Taxminiy narx</span>
        <strong className="figure text-h2 text-gold-light">{plan.closed ? formatNumber(result.total) : "0"}</strong> so'm
      </p>
      <Button size="lg" className="shrink-0" disabled={!plan.closed} onClick={() => setRequesting(true)}>Zakaz qoldirish</Button>
    </>
  );

  return (
    <div className="min-h-dvh pb-24 lg:pb-8">
      <header className="flex h-18 items-center gap-2 border-b border-line px-4 sm:px-6">
        <Link href="/" aria-label="Bosh sahifa" className="-ml-2 grid size-11 place-items-center rounded-md hover:bg-surface hover:text-gold"><ArrowLeft className="size-5.5" /></Link>
        <span className="hidden sm:block"><Logo /></span>
        <h1 className="whitespace-nowrap text-h3 font-semibold sm:ml-auto">3D konfigurator</h1>
        <span className="ml-auto sm:ml-0"><StatusBadge tone="gold" text="Sinov" /></span>
      </header>

      <main className="mx-auto max-w-[90rem] space-y-5 p-4 sm:px-6 sm:py-5">
        <div className="grid items-start gap-5 lg:grid-cols-[25rem_1fr]">
          <PlanEditor state={state} dispatch={dispatch} roof={plan.closed ? model.roof : null} />
          <div className="space-y-5 lg:sticky lg:top-5 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <HouseViewer
              plan={house.points} model={model} settings={settings} view={view} onView={setView} isDrawing={!plan.closed}
              className="h-[54dvh] min-h-88 lg:h-[min(68dvh,42rem)]"
            />
            <section aria-label="Taxminiy narx" className="panel hidden items-center justify-between gap-6 p-5 lg:flex">
              {plan.closed && <p className="order-last text-right text-muted xl:order-none">{formatNumber(sheets.length)} ta list, {formatDecimal(runningMetres(sheets), 1)} p. m</p>}
              {price}
            </section>
          </div>
          <div className="space-y-5 lg:col-start-1">
            <RoofOptions plan={plan} dispatch={dispatch} house={settings.house} slopeLength={Math.max(...model.drawnRoof.map(({ length }) => length))} onChange={changeHouse} />
            <MaterialOptions settings={settings} yardLength={autoFenceLength(house)} onHouse={changeHouse} onMaterial={changeMaterial} />
            <SizeOptions house={settings.house} onChange={changeHouse} />
          </div>
        </div>

        <TrimCatalog settings={settings} counted={result.trims} windows={windowsIn(model)} onChange={change} onAdd={(trim) => trim.place === "cornice" && setView("cornice")} />
        {plan.closed ? (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <CutList model={model} working={settings.house.sheet.working} />
            <EstimateCard {...project} onPrice={changePrice} />
          </div>
        ) : (
          <Card title="Smeta"><EmptyState icon={Calculator} title="Reja hali yakunlanmagan" text="Devorlarni chizib, Yakunlash tugmasini bosing. Listlar soni va narx shu yerda chiqadi." /></Card>
        )}
        <p className="text-small text-muted">Narxlar taxminiy. Zakaz o'lchovdan keyin tasdiqlanadi.</p>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-3 border-t border-line bg-card px-4 py-3 lg:hidden">{price}</div>
      {requesting && <RequestModal {...project} onClose={() => setRequesting(false)} />}
    </div>
  );
}
