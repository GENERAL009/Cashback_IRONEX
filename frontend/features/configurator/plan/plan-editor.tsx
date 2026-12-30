"use client";

import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, type LucideIcon, PencilLine, Plus, Trash2, Undo2, X } from "lucide-react";
import { type Dispatch, useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { RangeInput, Toggle } from "@/components/ui/field";
import { NumberInput } from "@/components/ui/number-input";
import { type Arch, MAX_ARCHES } from "../calc/arches";
import { type Point, rangeOf } from "../calc/polygon";
import { type Roof, wallAt } from "../calc/roof";
import { type Plan, SHAPES, type ShapeKey } from "./plan";
import { PlanDrawing } from "./plan-drawing";
import type { PlanAction, PlanState } from "./use-plan";

type Props = {
  state: PlanState;
  dispatch: Dispatch<PlanAction>;
  roof: Roof | null;
  /** Mansarddagi arkalar. Oddiy tomda null: arka qo'yilmaydi. */
  arches: Arch[] | null;
};

export function PlanEditor({ state, dispatch, roof, arches }: Props) {
  const { plan, past, selected, error } = state;
  return (
    <Card title="1. Uy rejasi" action={<IconButton label="Orqaga" className="-mr-2" disabled={past.length === 0} onClick={() => dispatch({ type: "undo" })}><Undo2 className="size-5" /></IconButton>}>
      <div className="space-y-4">
        <Shapes onPick={(shape) => dispatch({ type: "shape", shape })} />
        <PlanDrawing
          state={state}
          roof={roof}
          arches={arches ?? []}
          onSelect={(wall) => dispatch({ type: "select", wall })}
          onTap={(point) => dispatch({ type: "tap", point })}
          onClose={() => dispatch({ type: "close" })}
        />
        {error && <p role="alert" className="text-small text-error">{error}</p>}
        {!plan.closed && <DrawControls dispatch={dispatch} canClose={plan.points.length > 2} />}
        {plan.closed && selected !== null && <WallPanel key={selected} plan={plan} wall={selected} arches={arches} dispatch={dispatch} />}
        {plan.closed && selected === null && (
          <div className="space-y-3">
            <p className="text-small text-muted">Devorni bosib, uzunligi yoki qiyaligini o'zgartiring. Oltin rangdagi devorga qiyalik tushmaydi. {arches && "Mansardga arka qo'yish uchun ham devorni bosing. "}O'lchamlar santimetrda.</p>
            <Button variant="secondary" block onClick={() => dispatch({ type: "clear" })}><PencilLine className="size-4.5" aria-hidden />Noldan chizish</Button>
          </div>
        )}
      </div>
    </Card>
  );
}

/** Tayyor shakllar */
function Shapes({ onPick }: { onPick: (shape: ShapeKey) => void }) {
  return (
    <div role="group" aria-label="Tayyor shakllar" className="grid grid-cols-4 gap-2">
      {(Object.keys(SHAPES) as ShapeKey[]).map((key) => {
        const { name, points } = SHAPES[key];
        const [width, height] = [rangeOf(points, 0)[1], rangeOf(points, 1)[1]];
        return (
          <button key={key} type="button" title={name} aria-label={name} onClick={() => onPick(key)} className="grid h-12 place-items-center rounded-md border border-line bg-surface text-muted transition-colors hover:border-gold hover:text-gold-light">
            <svg viewBox={`-1 -1 ${width + 2} ${height + 2}`} className="h-6" aria-hidden><polygon points={points.join(" ")} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" /></svg>
          </button>
        );
      })}
    </div>
  );
}

const ARROWS: { label: string; icon: LucideIcon; direction: Point }[] = [
  { label: "Yuqoriga", icon: ArrowUp, direction: [0, -1] },
  { label: "Pastga", icon: ArrowDown, direction: [0, 1] },
  { label: "Chapga", icon: ArrowLeft, direction: [-1, 0] },
  { label: "O'ngga", icon: ArrowRight, direction: [1, 0] },
];

/** Chizish: to'rda bosiladi yoki uzunlik yozib, strelka bosiladi */
function DrawControls({ dispatch, canClose }: { dispatch: Dispatch<PlanAction>; canClose: boolean }) {
  const [length, setLength] = useState<number | null>(600);
  return (
    <div className="space-y-3">
      <p className="text-small text-muted">Burchaklarni to'rda bosing yoki devor uzunligini yozib, strelkani bosing. Oxirida "Yakunlash".</p>
      <NumberInput label="Devor uzunligi, sm" value={length} onChange={setLength} />
      <div className="grid grid-cols-4 gap-2">
        {ARROWS.map(({ label, icon: Icon, direction }) => (
          <Button key={label} variant="secondary" className="min-h-12" aria-label={label} title={label} onClick={() => dispatch({ type: "draw", direction, length })}><Icon className="size-5" /></Button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={() => dispatch({ type: "clear" })}><Trash2 className="size-4.5" aria-hidden />Tozalash</Button>
        <Button disabled={!canClose} onClick={() => dispatch({ type: "close" })}><Check className="size-4.5" aria-hidden />Yakunlash</Button>
      </div>
    </div>
  );
}

/** Tanlangan devor: uzunligi, qiyaligi va mansard arkalari */
function WallPanel({ plan, wall, arches, dispatch }: { plan: Plan; wall: number; arches: Arch[] | null; dispatch: Dispatch<PlanAction> }) {
  const [a, b] = wallAt(plan.points, wall);
  const [length, setLength] = useState<number | null>(Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) * 100));
  return (
    <form
      className="rounded-md border border-gold/60 bg-gold/5 p-3.5"
      onSubmit={(event) => {
        event.preventDefault();
        dispatch({ type: "resize", length });
      }}
    >
      <div className="grid grid-cols-[1fr_auto_auto] items-end gap-2">
        <NumberInput label="Devor uzunligi, sm" value={length} onChange={setLength} />
        <Button type="submit" className="min-h-12">Qo'llash</Button>
        <IconButton label="Yopish" className="size-12" onClick={() => dispatch({ type: "select", wall: null })}><X className="size-5" /></IconButton>
      </div>
      {plan.shed
        ? <p className="mt-3 text-small text-muted">Bitta qiyalikli tom old tomonga tushadi.</p>
        : <div className="mt-2"><Toggle label="Shu tomonga qiyalik tushadi" checked={!plan.gables.includes(wall)} onChange={() => dispatch({ type: "toggle-gable" })} /></div>}
      {arches && !plan.shed && !plan.gables.includes(wall) && <WallArches plan={plan} wall={wall} arches={arches} dispatch={dispatch} />}
    </form>
  );
}

/** Shu tomondagi arkalar: qo'shish, joyini surish, olib tashlash */
function WallArches({ plan, wall, arches, dispatch }: { plan: Plan; wall: number; arches: Arch[]; dispatch: Dispatch<PlanAction> }) {
  const [a, b] = wallAt(plan.points, wall);
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const own = plan.arches.flatMap(({ wall: side, along }, spot) => (side === wall ? [{ spot, along }] : []));
  return (
    <div className="mt-2 space-y-2 border-t border-line pt-3">
      <p className="font-semibold">Shu tomondagi arkalar</p>
      {own.map(({ spot, along }, index) => (
        <div key={spot}>
          <div className="grid grid-cols-[1fr_auto] items-end gap-2">
            <RangeInput
              label={`${index + 1}-arka joyi, devor boshidan`} text={`${Math.round(along * 100)} sm`} min={0} max={length} step={0.05} value={along}
              onChange={(next) => dispatch({ type: "move-arch", spot, along: Math.round(next * 100) / 100 })}
            />
            <IconButton label={`${index + 1}-arkani olib tashlash`} onClick={() => dispatch({ type: "remove-arch", spot })}><Trash2 className="size-5" /></IconButton>
          </div>
          {!arches.some((arch) => arch.spot === spot) && <p className="text-small text-gold-light">Arka bu yerga sig'madi. Enini kichraytiring yoki mansardni balandroq qiling.</p>}
        </div>
      ))}
      <Button variant="secondary" block disabled={plan.arches.length >= MAX_ARCHES} onClick={() => dispatch({ type: "add-arch" })}><Plus className="size-4.5" aria-hidden />Arka qo'shish</Button>
    </div>
  );
}
