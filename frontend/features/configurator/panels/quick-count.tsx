"use client";

import { useState } from "react";
import { DecimalInput } from "@/components/ui/number-input";
import { formatDecimal, formatNumber } from "@/lib/format";
import { coverSurface, cutList, runningMetres, type SheetSize, type Surface } from "../calc/sheets";

const flat = (width: number, length: number): Surface => ({
  origin: [0, 0, 0], u: [1, 0, 0], v: [0, 0, 1], polygons: [[[0, 0], [width, 0], [width, length], [0, length]]],
});

/** Bitta to'g'ri qiyalikka nechta list ketadi: uy chizmasdan tez tekshirish uchun */
export function QuickCount({ sheet }: { sheet: SheetSize }) {
  const [width, setWidth] = useState(15);
  const [length, setLength] = useState(5);
  const { sheets } = coverSurface(flat(width, length), sheet);
  return (
    <div className="border-t border-line pt-4">
      <h3 className="mb-3 font-semibold">Tez hisob: bitta qiyalik</h3>
      <div className="grid grid-cols-2 items-end gap-3">
        <DecimalInput label="Eni, m" min={0.1} max={500} value={width} onChange={setWidth} />
        <DecimalInput label="Bo'yi, m" min={0.1} max={100} value={length} onChange={setLength} />
      </div>
      <p aria-live="polite" className="mt-3 flex flex-wrap items-baseline gap-x-2">
        <strong className="figure text-h2 text-gold-light">{formatNumber(sheets.length)} ta list</strong>
        <span className="text-muted">
          {cutList(sheets).map((cut) => `${formatDecimal(cut.length)} m dan`).join(", ")}, jami {formatDecimal(runningMetres(sheets), 1)} p. m
        </span>
      </p>
    </div>
  );
}
