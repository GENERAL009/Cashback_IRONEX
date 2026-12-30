"use client";

import { Calculator } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { CutList } from "./panels/cut-list";
import { MaterialOptions } from "./panels/material-options";
import { RoofOptions } from "./panels/roof-options";
import { SizeOptions } from "./panels/size-options";
import { TrimCatalog } from "./panels/trim-catalog";
import { PlanEditor } from "./plan/plan-editor";
import { autoFenceLength } from "./project";
import type { View } from "./scene/house-scene";
import { HouseViewer } from "./scene/house-viewer";
import type { Trim } from "./trims";
import type { Editor } from "./use-editor";

type Props = {
  editor: Editor;
  /** 3D ostidagi panel: keng ekranda natija va asosiy tugma */
  label: string;
  panel?: ReactNode;
  /** Mahsulotlar ro'yxati: saytda faqat soni, adminkada narxi bilan. Berilmasa, profnastil ro'yxati ham chiqmaydi. */
  products?: ReactNode;
};

/** Uy rejasi, 3D ko'rinish va hamma tanlovlar. Sayt va adminka uchun umumiy. */
export function EditorLayout({ editor, label, panel, products }: Props) {
  const { state, dispatch, change, changeHouse, changeMaterial, ready, project } = editor;
  const { plan, house } = state;
  const { model, settings } = project;
  const [view, setView] = useState<View>("house");
  function showTrim({ place }: Trim) {
    if (place === "cornice" || place === "gutter") setView("cornice");
    if (place === "break") setView("house");
  }

  return (
    <div className="space-y-5">
      <div className="grid items-start gap-5 lg:grid-cols-[25rem_1fr]">
        <PlanEditor state={state} dispatch={dispatch} roof={ready ? model.roof : null} arches={ready && settings.house.mansard.enabled ? model.arches : null} />
        <div className="space-y-5 lg:sticky lg:top-5 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <HouseViewer
            plan={house.points} model={model} settings={settings} view={view} onView={setView} isDrawing={!ready}
            className="h-[54dvh] min-h-88 lg:h-[min(68dvh,42rem)]"
          />
          {ready && panel && <section aria-label={label} className="panel hidden items-center justify-between gap-6 p-5 lg:flex">{panel}</section>}
        </div>
        <div className="space-y-5 lg:col-start-1">
          <RoofOptions plan={plan} dispatch={dispatch} house={settings.house} onChange={changeHouse} />
          <MaterialOptions settings={settings} yardLength={autoFenceLength(house)} onHouse={changeHouse} onMaterial={changeMaterial} />
          <SizeOptions house={settings.house} onChange={changeHouse} />
        </div>
      </div>

      <TrimCatalog settings={settings} counted={project.estimate.trims} onChange={change} onAdd={showTrim} />
      {products && (ready ? (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <CutList model={model} sheets={settings.house.sheets} />
          {products}
        </div>
      ) : (
        <Card title="Kerakli mahsulotlar"><EmptyState icon={Calculator} title="Reja hali yakunlanmagan" text="Devorlarni chizib, Yakunlash tugmasini bosing. Listlar va detallar soni shu yerda chiqadi." /></Card>
      ))}
    </div>
  );
}
