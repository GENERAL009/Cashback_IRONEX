"use client";

import { Card } from "@/components/ui/card";
import { DecimalInput } from "@/components/ui/number-input";
import { type House, sheetSize } from "../project";
import { QuickCount } from "./quick-count";

/** List uzunligi va devor o'lchamlari. List eni gofra bilan birga tanlanadi. */
export function SizeOptions({ house, onChange }: { house: House; onChange: (changes: Partial<House>) => void }) {
  return (
    <Card title="4. Profnastil va o'lchamlar">
      <div className="space-y-4">
        <div className="grid grid-cols-2 items-end gap-3">
          <DecimalInput label="Listning maks. uzunligi, m" min={2} max={12} value={house.maxLength} onChange={(maxLength) => onChange({ maxLength })} />
          <DecimalInput label="Devor balandligi, m" min={2} max={8} value={house.wallHeight} onChange={(wallHeight) => onChange({ wallHeight })} />
          <DecimalInput label="Karniz chiqishi, m" min={0} max={1.2} value={house.overhang} onChange={(overhang) => onChange({ overhang })} />
        </div>
        <QuickCount sheet={sheetSize(house, "roof")} />
      </div>
    </Card>
  );
}
