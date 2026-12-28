"use client";

import { useState } from "react";
import { DecimalInput } from "@/components/ui/number-input";
import { formatDecimal, formatNumber } from "@/lib/format";
import { coverSurface, cutList, runningMetres, type SheetSize, type Surface } from "../calc/sheets";

const flat = (width: number, length: number): Surface => ({
  origin: [0, 0, 0], u: [1, 0, 0], v: [0, 0, 1], polygons: [[[0, 0], [width, 0], [width, length], [0, length]]],
});

/**
 * Ikki qiyalikli tomni uy o'lchamidan tez hisoblash. Bitta qiyalik uchun: uzunligi × (eni / 2) / ishchi eni = pogon metr,
 * list uzunligi eni / 2. 15 × 10 m uy: 15 × 5 / 1,07 ≈ 70 p. m, ya'ni 5 m dan 14 ta.
 */
export function QuickCount({ sheet }: { sheet: SheetSize }) {
  const [length, setLength] = useState(15);
  const [width, setWidth] = useState(10);
  const half = width / 2;
  const { sheets } = coverSurface(flat(length, half), sheet);
  const cuts = cutList(sheets).map((cut) => `${formatDecimal(cut.length)} m dan`).join(", ");
  return (
    <div className="border-t border-line pt-4">
      <h3 className="mb-3 font-semibold">Tez hisob: ikki qiyalikli tom</h3>
      <div className="grid grid-cols-2 items-end gap-3">
        <DecimalInput label="Uy uzunligi, m" min={0.1} max={500} value={length} onChange={setLength} />
        <DecimalInput label="Uy eni, m" min={0.2} max={200} value={width} onChange={setWidth} />
      </div>
      <div aria-live="polite" className="mt-3 space-y-1">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-muted">Bitta qiyalik:</span>
          <strong className="figure text-h2 text-gold-light">{formatNumber(sheets.length)} ta list</strong>
          <span className="text-muted">{cuts}</span>
        </p>
        <p>Butun tom (2 qiyalik): <strong>{formatNumber(sheets.length * 2)} ta list</strong>, {formatDecimal(runningMetres(sheets) * 2, 1)} p. m</p>
        <p className="text-small text-muted">
          Bitta qiyalik hisobi: {formatDecimal(length)} × ({formatDecimal(width)} ÷ 2) ÷ {formatDecimal(sheet.working, 3)} ≈ {formatNumber(Math.round((length * half) / sheet.working))} p. m. Listlar soni butun songa yaxlitlanadi.
        </p>
      </div>
    </div>
  );
}
