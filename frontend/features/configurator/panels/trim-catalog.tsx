"use client";

import { Check, Plus } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/field";
import { DecimalInput, OptionalDecimalInput } from "@/components/ui/number-input";
import { cn } from "@/lib/cn";
import { formatDecimal, formatNumber } from "@/lib/format";
import type { CountedTrim } from "../calc/trims";
import { colorOf } from "../catalog";
import type { Settings } from "../project";
import { type ChosenTrim, isCornice, toggleTrim, type Trim, trimHex, trimName, type TrimPlace, TRIMS } from "../trims";
import { ColorPicker } from "./color-picker";
import { TrimPicture } from "./trim-picture";

type Props = {
  settings: Settings;
  /** Tanlangan detallarning rejadan chiqqan soni va uzunligi */
  counted: CountedTrim[];
  onChange: (changes: Partial<Settings>) => void;
  /** Detal qo'shildi, olib tashlansa chaqirilmaydi */
  onAdd: (trim: Trim) => void;
};

export function TrimCatalog({ settings, counted, onChange, onAdd }: Props) {
  const { trims, materials, byTotalLength, house: { mansard } } = settings;
  const { hex } = colorOf(materials.roof.ral);
  const change = (id: string, changes: Partial<ChosenTrim>) =>
    onChange({ trims: trims.map((chosen) => (chosen.id === id ? { ...chosen, ...changes } : chosen)) });

  function toggle(trim: Trim) {
    const next = toggleTrim(trims, trim);
    onChange({ trims: next });
    if (next.some(({ id }) => id === trim.id)) onAdd(trim);
  }

  const cards = (list: Trim[]) => (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
      {list.map((trim) => (
        <li key={trim.id}>
          <TrimCard
            trim={trim} hex={trimHex(trims.find(({ id }) => id === trim.id), hex)}
            count={counted.find((item) => item.trim.id === trim.id)?.count} onClick={() => toggle(trim)}
          />
        </li>
      ))}
    </ul>
  );

  return (
    <Card title="Qo'shimcha detallar">
      <p className="mb-4 text-muted">Detalni hisobga qo'shish uchun rasmini bosing, olib tashlash uchun yana bosing. Luks tarnov oddiy tarnov o'rniga qo'yiladi. Karniz rangini qo'shgandan keyin pastda tanlaysiz.</p>
      {cards(TRIMS.filter(({ place }) => place !== "break"))}
      {mansard.enabled && (
        <section className="mt-6">
          <h3 className="text-h3 font-semibold">Mansard tepasidagi karniz</h3>
          <p className="mb-4 mt-1 text-muted">Mansardning tik qismi tugagan chiziq bo'ylab aylanib chiqadi. Pastdagi karnizdan alohida tanlanadi.</p>
          {cards(TRIMS.filter(({ place }) => place === "break"))}
        </section>
      )}
      {counted.length > 0 && (
        <div className="mt-5 space-y-3">
          {counted.map((item) => (
            <TrimFields key={item.trim.id} item={item} roofHex={hex} onChange={(changes) => change(item.trim.id, changes)} />
          ))}
          <Checkbox label="Umumiy uzunlik bo'yicha sanash (qoldiqlar ham ishlatiladi)" checked={byTotalLength} onChange={(event) => onChange({ byTotalLength: event.target.checked })} />
        </div>
      )}
    </Card>
  );
}

/** `count`: hisobga qo'shilgan bo'lsa nechta ketishi */
function TrimCard({ trim, hex, count, onClick }: { trim: Trim; hex: string; count?: number; onClick: () => void }) {
  const isChosen = count !== undefined;
  const Icon = isChosen ? Check : Plus;
  return (
    <button
      type="button"
      aria-pressed={isChosen}
      onClick={onClick}
      className={cn("flex size-full flex-col rounded-md border p-2 text-center transition-colors", isChosen ? "border-gold bg-gold/8" : "border-line bg-surface/50 hover:border-line-strong")}
    >
      <span className="block rounded-sm bg-black px-2 py-1"><TrimPicture trim={trim} hex={hex} /></span>
      <span className="mt-2 font-medium leading-snug">{trimName(trim)}</span>
      <span className={cn("mt-auto flex items-center justify-center gap-1.5 pb-1 pt-2 text-small font-semibold", isChosen ? "text-gold-light" : "text-muted")}>
        <Icon className="size-4" aria-hidden />{isChosen ? `Qo'shildi: ${formatNumber(count)} dona` : "Qo'shish"}
      </span>
    </button>
  );
}

/** Balandligi o'zgartiriladigan detallar */
const WITH_HEIGHT: TrimPlace[] = ["eave", "cornice", "break"];

function TrimFields({ item: { trim, chosen, count, metres }, roofHex, onChange }: { item: CountedTrim; roofHex: string; onChange: (changes: Partial<ChosenTrim>) => void }) {
  const { place } = trim;
  return (
    <fieldset className="rounded-md border border-line bg-surface/40 p-3.5">
      <legend className="px-1.5 font-semibold">{trimName(chosen)}</legend>
      <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <DecimalInput label="Detal uzunligi, m" min={0.3} max={12} value={chosen.length} onChange={(length) => onChange({ length })} />
        <DecimalInput label="Ustma-ust, sm" min={0} max={100} value={chosen.overlap} onChange={(overlap) => onChange({ overlap })} />
        <OptionalDecimalInput label="Umumiy uzunlik, m" max={5000} placeholder={`avto: ${formatDecimal(metres, 1)}`} value={chosen.metres} onChange={(next) => onChange({ metres: next })} />
        {WITH_HEIGHT.includes(place) && <DecimalInput label="Balandligi, sm" min={1} max={100} value={chosen.height} onChange={(height) => onChange({ height })} />}
        {isCornice(trim) && <OptionalDecimalInput label={place === "break" ? "Tomdan chiqishi, sm" : "Devordan chiqishi, sm"} max={150} placeholder="avto" value={chosen.depth} onChange={(depth) => onChange({ depth })} />}
      </div>
      {isCornice(trim) && (
        <div className="mt-4">
          <ColorPicker<null> label="Karniz rangi" value={chosen.ral} auto={{ label: "Tom rangida", hex: roofHex }} onChange={(ral) => onChange({ ral })} />
        </div>
      )}
      {count === 0 && <p className="mt-3 text-small text-gold-light">Bu rejada bunday joy yo'q. Kerak bo'lsa, umumiy uzunligini o'zingiz yozing.</p>}
    </fieldset>
  );
}
