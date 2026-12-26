"use client";

import { type KeyboardEvent, type PointerEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Dashboard } from "@/lib/api/types";
import { formatCompact, formatNumber, MONTHS, MONTHS_SHORT } from "@/lib/format";
import { useElementWidth } from "@/lib/use-element-width";

type MonthSales = Dashboard["sales_by_month"][number];

const HEIGHT = 280;
const PAD = { top: 34, right: 18, bottom: 30, left: 48 };
const MAX_TICKS = 5;

/** "2027-01" -> 0 */
const monthIndex = ({ month }: MonthSales) => Number(month.slice(5, 7)) - 1;
const monthTitle = (sale: MonthSales) => `${MONTHS[monthIndex(sale)]} ${sale.month.slice(0, 4)}`;

/** O'qdagi bo'linma: 1, 2 yoki 5 ga karrali yaxlit son, 1 mln dan kichik emas */
function axisStep(max: number) {
  const rough = Math.max(max / MAX_TICKS, 1_000_000);
  const power = 10 ** Math.floor(Math.log10(rough));
  return power * [1, 2, 5, 10].find((factor) => factor * power >= rough)!;
}

function SalesTable({ data }: { data: MonthSales[] }) {
  return (
    <table className="w-full">
      <thead>
        <tr className="border-b border-line text-left text-small text-muted">
          <th scope="col" className="h-10 font-medium">Oy</th>
          <th scope="col" className="text-right font-medium">Savdo, so'm</th>
        </tr>
      </thead>
      <tbody>
        {data.map((sale) => (
          <tr key={sale.month} className="h-10 border-b border-line/70 last:border-0">
            <td>{monthTitle(sale)}</td>
            <td className="num text-right font-medium">{formatNumber(sale.usta_amount)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SalesLine({ data }: { data: MonthSales[] }) {
  const { ref, width } = useElementWidth<HTMLDivElement>(640);
  const [active, setActive] = useState<number | null>(null);

  const amounts = data.map((sale) => sale.usta_amount);
  const highest = Math.max(...amounts);
  const step = axisStep(highest);
  const max = Math.max(1, Math.ceil(highest / step)) * step;
  const x = (index: number) => PAD.left + (index * (width - PAD.left - PAD.right)) / (data.length - 1);
  const y = (amount: number) => PAD.top + (1 - amount / max) * (HEIGHT - PAD.top - PAD.bottom);
  const line = amounts.map((amount, index) => `${index ? "L" : "M"}${x(index).toFixed(1)} ${y(amount).toFixed(1)}`).join("");
  const floor = HEIGHT - PAD.bottom;
  const peak = amounts.indexOf(highest);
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
        aria-label={`12 oylik savdo. Eng yuqori oy: ${monthTitle(data[peak])}, ${formatCompact(highest)} so'm. Oylar bo'yicha yurish uchun chap va o'ng tugmalar.`}
        className="block touch-pan-y"
        onPointerMove={onPointer}
        onPointerDown={onPointer}
        onPointerLeave={() => setActive(null)}
        onKeyDown={onKeyDown}
        onFocus={() => setActive(peak)}
        onBlur={() => setActive(null)}
      >
        {Array.from({ length: max / step + 1 }, (_, index) => index * step).map((tick) => (
          <g key={tick}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} stroke="var(--color-line)" />
            <text x={PAD.left - 10} y={y(tick) + 4} textAnchor="end" fontSize="12" fill="var(--color-muted)">{formatNumber(tick / 1_000_000)}</text>
          </g>
        ))}
        <text x={PAD.left - 10} y={14} textAnchor="end" fontSize="12" fill="var(--color-muted)">mln</text>
        {data.map((sale, index) => index % labelEvery === 0 && (
          <text key={sale.month} x={x(index)} y={HEIGHT - 8} textAnchor="middle" fontSize="12" fill={active === index ? "var(--color-ink)" : "var(--color-muted)"}>{MONTHS_SHORT[monthIndex(sale)]}</text>
        ))}
        <path d={`${line}L${x(data.length - 1)} ${floor}L${x(0)} ${floor}Z`} fill="var(--color-gold)" fillOpacity=".1" />
        <path d={line} fill="none" stroke="var(--color-gold)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {active === null ? highest > 0 && (
          <>
            <circle cx={x(peak)} cy={y(highest)} r="4.5" fill="var(--color-gold)" stroke="var(--color-card)" strokeWidth="2" />
            <text x={Math.min(x(peak), width - 28)} y={y(highest) - 12} textAnchor="middle" fontSize="13" fontWeight="650" fill="var(--color-ink)">{formatCompact(highest)}</text>
          </>
        ) : (
          <>
            <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={floor} stroke="var(--color-line-strong)" />
            <circle cx={x(active)} cy={y(amounts[active])} r="5.5" fill="var(--color-gold)" stroke="var(--color-card)" strokeWidth="2" />
          </>
        )}
      </svg>
      {active !== null && (
        <div
          role="status"
          className="pointer-events-none absolute top-0 rounded-md border border-line-strong bg-surface px-3 py-1.5 shadow-pop"
          style={{ left: Math.max(0, Math.min(width - 168, x(active) - 84)), width: 168 }}
        >
          <p className="num font-bold">{formatNumber(amounts[active])}</p>
          <p className="text-small text-muted">{monthTitle(data[active])}, so'm</p>
        </div>
      )}
    </div>
  );
}

/** Oxirgi 12 oy, bajarilgan va ustaga yozilgan zakazlar bo'yicha */
export function SalesChart({ data }: { data: MonthSales[] }) {
  const [asTable, setAsTable] = useState(false);
  const total = data.reduce((sum, sale) => sum + sale.usta_amount, 0);
  return (
    <Card
      title="Ustalar olib kelgan savdo"
      action={<Button variant="ghost" size="sm" onClick={() => setAsTable(!asTable)}>{asTable ? "Grafik" : "Jadval"}</Button>}
    >
      <p className="mb-3 text-muted">So'nggi 12 oyda <strong className="figure text-ink">{formatCompact(total)}</strong> so'm</p>
      {asTable ? <SalesTable data={data} /> : <SalesLine data={data} />}
    </Card>
  );
}
