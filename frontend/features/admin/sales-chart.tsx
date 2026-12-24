"use client";

import { type KeyboardEvent, type PointerEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatCompact, formatNumber, MONTHS, MONTHS_SHORT } from "@/lib/format";
import { useElementWidth } from "@/lib/use-element-width";

type MonthlySale = { month: number; amount: number };

const HEIGHT = 280;
const PAD = { top: 34, right: 18, bottom: 30, left: 48 };
const STEP = 200_000_000;

function SalesTable({ data }: { data: MonthlySale[] }) {
  return (
    <table className="w-full">
      <thead>
        <tr className="border-b border-line text-left text-small text-muted">
          <th scope="col" className="h-10 font-medium">Oy</th>
          <th scope="col" className="text-right font-medium">Savdo, so'm</th>
        </tr>
      </thead>
      <tbody>
        {data.map(({ month, amount }) => (
          <tr key={month} className="h-10 border-b border-line/70 last:border-0">
            <td>{MONTHS[month]}</td>
            <td className="num text-right font-medium">{formatNumber(amount)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SalesLine({ data }: { data: MonthlySale[] }) {
  const { ref, width } = useElementWidth<HTMLDivElement>(640);
  const [active, setActive] = useState<number | null>(null);

  const max = Math.ceil(Math.max(...data.map(({ amount }) => amount)) / STEP) * STEP;
  const x = (index: number) => PAD.left + (index * (width - PAD.left - PAD.right)) / (data.length - 1);
  const y = (amount: number) => PAD.top + (1 - amount / max) * (HEIGHT - PAD.top - PAD.bottom);
  const line = data.map(({ amount }, index) => `${index ? "L" : "M"}${x(index).toFixed(1)} ${y(amount).toFixed(1)}`).join("");
  const floor = HEIGHT - PAD.bottom;
  const peak = data.reduce((best, { amount }, index) => (amount > data[best].amount ? index : best), 0);
  const labelEvery = width < 520 ? 2 : 1;

  function onPointer(event: PointerEvent<SVGSVGElement>) {
    const position = event.clientX - event.currentTarget.getBoundingClientRect().left;
    const index = Math.round(((position - PAD.left) / (width - PAD.left - PAD.right)) * (data.length - 1));
    setActive(Math.max(0, Math.min(data.length - 1, index)));
  }

  function onKeyDown(event: KeyboardEvent) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    setActive((index) => Math.max(0, Math.min(data.length - 1, (index ?? peak) + step)));
  }

  return (
    <div ref={ref} className="relative">
      <svg
        width={width}
        height={HEIGHT}
        tabIndex={0}
        role="img"
        aria-label={`12 oylik savdo. Eng yuqori oy: ${MONTHS[data[peak].month]}, ${formatCompact(data[peak].amount)} so'm. Oylar bo'yicha yurish uchun chap va o'ng tugmalar.`}
        className="block touch-pan-y"
        onPointerMove={onPointer}
        onPointerDown={onPointer}
        onPointerLeave={() => setActive(null)}
        onKeyDown={onKeyDown}
        onFocus={() => setActive(peak)}
        onBlur={() => setActive(null)}
      >
        {Array.from({ length: max / STEP + 1 }, (_, index) => index * STEP).map((tick) => (
          <g key={tick}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} stroke="var(--color-line)" />
            <text x={PAD.left - 10} y={y(tick) + 4} textAnchor="end" fontSize="12" fill="var(--color-muted)">{tick / 1_000_000}</text>
          </g>
        ))}
        <text x={PAD.left - 10} y={14} textAnchor="end" fontSize="12" fill="var(--color-muted)">mln</text>
        {data.map(({ month }, index) => index % labelEvery === 0 && (
          <text key={month} x={x(index)} y={HEIGHT - 8} textAnchor="middle" fontSize="12" fill={active === index ? "var(--color-ink)" : "var(--color-muted)"}>{MONTHS_SHORT[month]}</text>
        ))}
        <path d={`${line}L${x(data.length - 1)} ${floor}L${x(0)} ${floor}Z`} fill="var(--color-gold)" fillOpacity=".1" />
        <path d={line} fill="none" stroke="var(--color-gold)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {active === null ? (
          <>
            <circle cx={x(peak)} cy={y(data[peak].amount)} r="4.5" fill="var(--color-gold)" stroke="var(--color-card)" strokeWidth="2" />
            <text x={x(peak)} y={y(data[peak].amount) - 12} textAnchor="middle" fontSize="13" fontWeight="650" fill="var(--color-ink)">{formatCompact(data[peak].amount)}</text>
          </>
        ) : (
          <>
            <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={floor} stroke="var(--color-line-strong)" />
            <circle cx={x(active)} cy={y(data[active].amount)} r="5.5" fill="var(--color-gold)" stroke="var(--color-card)" strokeWidth="2" />
          </>
        )}
      </svg>
      {active !== null && (
        <div
          role="status"
          className="pointer-events-none absolute top-0 rounded-md border border-line-strong bg-surface px-3 py-1.5 shadow-pop"
          style={{ left: Math.max(0, Math.min(width - 168, x(active) - 84)), width: 168 }}
        >
          <p className="num font-bold">{formatNumber(data[active].amount)}</p>
          <p className="text-small text-muted">{MONTHS[data[active].month]}, so'm</p>
        </div>
      )}
    </div>
  );
}

export function SalesChart({ data, year }: { data: MonthlySale[]; year: number }) {
  const [asTable, setAsTable] = useState(false);
  const total = data.reduce((sum, { amount }) => sum + amount, 0);
  return (
    <Card
      title="Ustalar olib kelgan savdo"
      action={<Button variant="ghost" size="sm" onClick={() => setAsTable(!asTable)}>{asTable ? "Grafik" : "Jadval"}</Button>}
    >
      <p className="mb-3 text-muted">{year}-yil jami <strong className="figure text-ink">{formatCompact(total)}</strong> so'm</p>
      {asTable ? <SalesTable data={data} /> : <SalesLine data={data} />}
    </Card>
  );
}
