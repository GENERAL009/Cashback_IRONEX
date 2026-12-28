"use client";

import { Check } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { Card } from "@/components/ui/card";
import { Toggle } from "@/components/ui/field";
import { DecimalInput } from "@/components/ui/number-input";
import { Tabs } from "@/components/ui/tabs";
import { cn } from "@/lib/cn";
import { formatDecimal } from "@/lib/format";
import type { SheetWidth } from "../calc/sheets";
import { COLORS, colorOf, PROFILES, type ProfileKey } from "../catalog";
import type { House, Material, PartKey, Settings } from "../project";
import { PART_KEYS, PARTS } from "../project";
import { widthText } from "../summary";

type Props = {
  settings: Settings;
  /** Hovli chegarasi, metr */
  yardLength: number;
  onHouse: (changes: Partial<House>) => void;
  onMaterial: (part: PartKey, changes: Partial<Material>) => void;
};

/** Tom, devor va panjaraning rangi va profili. Devor va panjara xohlasa qo'shiladi. */
export function MaterialOptions({ settings: { house, materials }, yardLength, onHouse, onMaterial }: Props) {
  const [part, setPart] = useState<PartKey>("roof");
  const { fence } = house;
  const changeFence = (changes: Partial<House["fence"]>) => onHouse({ fence: { ...fence, ...changes } });
  const options = (
    <MaterialFields
      key={part} part={part} material={materials[part]} sheet={house.sheets[part]}
      onChange={(changes) => onMaterial(part, changes)} onSheet={(sheet) => onHouse({ sheets: { ...house.sheets, [part]: sheet } })}
    />
  );

  const panels: Record<PartKey, ReactNode> = {
    roof: options,
    walls: (
      <>
        <Toggle label="Devorni ham profnastil bilan yopish" checked={house.cladWalls} onChange={(cladWalls) => onHouse({ cladWalls })} />
        {house.cladWalls && options}
      </>
    ),
    fence: (
      <>
        <Toggle label="Panjara qo'shish" checked={fence.enabled} onChange={(enabled) => changeFence({ enabled })} />
        {fence.enabled && (
          <>
            <div className="grid grid-cols-2 items-end gap-3">
              <DecimalInput label="Balandligi, m" min={1} max={4} value={fence.height} onChange={(height) => changeFence({ height })} />
              <DecimalInput label="Uzunligi, m" min={1} max={2000} value={fence.length ?? yardLength} onChange={(length) => changeFence({ length })} />
            </div>
            <p className="text-small text-muted">
              Hovli chegarasi bo'yicha {formatDecimal(yardLength)} m, darvozasiz.
              {fence.length !== null && <> <button type="button" className="font-semibold text-gold-light underline-offset-4 hover:underline" onClick={() => changeFence({ length: null })}>Shunga qaytarish</button></>}
            </p>
            {options}
          </>
        )}
      </>
    ),
  };

  return (
    <Card title="3. Rang va profil">
      <Tabs fill label="Uy qismi" value={part} onChange={setPart} tabs={PART_KEYS.map((key) => ({ key, label: PARTS[key] }))}>
        <div className="space-y-5">{panels[part]}</div>
      </Tabs>
    </Card>
  );
}

const TILE_SECTION = "M1 15C3 6 13 6 15 15M15 15C17 6 27 6 29 15M29 15C31 6 41 6 43 15M43 15C45 6 55 6 57 15M57 15C59 6 73 6 75 15M1 5H75";

/** Gofra kesimi 76 × 20 maydonda: to'lqinlar soni va balandligi gofralarni bir-biridan ajratib turadi */
function sectionOf(profile: ProfileKey) {
  if (profile === "cherepitsa") return TILE_SECTION;
  const { waves, height } = PROFILES[profile];
  const [bottom, top] = [18, 18 - (3 + height / 6)];
  const step = 74 / waves;
  const at = (index: number, share: number) => (1 + (index + share) * step).toFixed(1);
  return `M1 ${bottom}${Array.from({ length: waves }, (_, index) =>
    `H${at(index, 0.25)}L${at(index, 0.35)} ${top}H${at(index, 0.65)}L${at(index, 0.75)} ${bottom}H${at(index, 1)}`).join("")}`;
}

type FieldsProps = {
  part: PartKey; material: Material; sheet: SheetWidth;
  onChange: (changes: Partial<Material>) => void;
  onSheet: (sheet: SheetWidth) => void;
};

function MaterialFields({ part, material, sheet, onChange, onSheet }: FieldsProps) {
  const id = useId();
  const profiles = (Object.keys(PROFILES) as ProfileKey[]).filter((key) => PROFILES[key].parts.includes(part));
  const color = colorOf(material.ral);

  return (
    <>
      <fieldset>
        <legend className="mb-2.5 flex w-full items-baseline justify-between gap-3">
          <span className="font-semibold">Rang</span>
          <span className="text-small text-muted">{color.ral}, {color.name}</span>
        </legend>
        <div className="grid grid-cols-5 gap-2.5">
          {COLORS.map(({ ral, name, hex }) => (
            <label key={ral} title={`${ral}, ${name}`} className="relative cursor-pointer">
              <input type="radio" name={`${id}-color`} checked={material.ral === ral} onChange={() => onChange({ ral })} aria-label={`${ral}, ${name}`} className="peer sr-only" />
              <span
                className="grid h-12 place-items-center rounded-md border border-line-strong ring-gold ring-offset-2 ring-offset-card transition-shadow peer-checked:ring-2 peer-focus-visible:ring-2"
                style={{ backgroundColor: hex }}
              >
                {material.ral === ral && <Check className="size-5 rounded-full bg-black/70 p-0.5 text-gold-light" aria-hidden />}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2.5 flex w-full items-baseline justify-between gap-3">
          <span className="font-semibold">Gofra turi</span>
          <span className="text-small text-muted">to'liq / ishchi eni</span>
        </legend>
        <div className="space-y-2">
          {profiles.map((key) => (
            <label key={key} className={cn("relative flex min-h-12 cursor-pointer items-center gap-3 rounded-md border px-4 transition-colors has-focus-visible:border-gold", material.profile === key ? "border-gold bg-gold/8" : "border-line hover:border-line-strong")}>
              <input type="radio" name={`${id}-profile`} checked={material.profile === key} onChange={() => onChange({ profile: key, price: PROFILES[key].price })} className="sr-only" />
              <svg viewBox="0 0 76 20" className={cn("w-16 shrink-0", material.profile === key ? "text-gold" : "text-muted")} aria-hidden><path d={sectionOf(key)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
              <span className="flex-1 font-medium">{PROFILES[key].name}</span>
              <span className="num whitespace-nowrap text-small text-muted">{widthText(PROFILES[key].sheet)}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="rounded-md border border-gold/60 bg-gold/5 p-3.5">
        {/* key: gofra almashganda maydonda eski matn qolmaydi */}
        <div key={material.profile} className="grid grid-cols-2 items-end gap-3">
          <DecimalInput label="To'liq eni, m" min={sheet.working} max={1.6} value={sheet.full} onChange={(full) => onSheet({ ...sheet, full })} />
          <DecimalInput label="Ishchi eni, m" min={0.3} max={sheet.full} value={sheet.working} onChange={(working) => onSheet({ ...sheet, working })} />
        </div>
        <p className="mt-3 text-small text-muted">Qo'shni list ustiga {formatDecimal((sheet.full - sheet.working) * 100, 1)} sm minadi, shuning uchun har list {formatDecimal(sheet.working, 3)} m joyni yopadi.</p>
      </div>
    </>
  );
}
