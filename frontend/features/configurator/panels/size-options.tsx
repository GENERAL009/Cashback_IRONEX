"use client";

import { Card } from "@/components/ui/card";
import { DecimalInput } from "@/components/ui/number-input";
import type { House } from "../project";
import { QuickCount } from "./quick-count";

/** List va devor o'lchamlari */
export function SizeOptions({ house, onChange }: { house: House; onChange: (changes: Partial<House>) => void }) {
  const { sheet } = house;
  const changeSheet = (changes: Partial<House["sheet"]>) => onChange({ sheet: { ...sheet, ...changes } });
  return (
    <Card title="4. Profnastil va o'lchamlar">
      <div className="space-y-4">
        <div className="rounded-md border border-gold/60 bg-gold/5 p-3.5">
          <div className="grid grid-cols-2 items-end gap-3">
            <DecimalInput label="Listning ishchi eni, m" min={0.3} max={sheet.full} value={sheet.working} onChange={(working) => changeSheet({ working })} />
            <DecimalInput label="To'liq eni, m" min={sheet.working} max={1.6} value={sheet.full} onChange={(full) => changeSheet({ full })} />
          </div>
          <p className="mt-3 text-small text-muted">Eni 1,25 m li rulon gofrlangach 1,15 m bo'ladi. Qo'shni list ustiga mingani uchun har biri 1,07 m joyni yopadi.</p>
        </div>
        <div className="grid grid-cols-2 items-end gap-3">
          <DecimalInput label="Listning maks. uzunligi, m" min={2} max={12} value={sheet.maxLength} onChange={(maxLength) => changeSheet({ maxLength })} />
          <DecimalInput label="Devor balandligi, m" min={2} max={8} value={house.wallHeight} onChange={(wallHeight) => onChange({ wallHeight })} />
          <DecimalInput label="Karniz chiqishi, m" min={0} max={1.2} value={house.overhang} onChange={(overhang) => onChange({ overhang })} />
        </div>
        <QuickCount sheet={sheet} />
      </div>
    </Card>
  );
}
