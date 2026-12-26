"use client";

import { Copy, FileDown } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { NumberCell } from "@/components/ui/number-input";
import { useToast } from "@/components/ui/toast";
import { formatDecimal, formatNumber } from "@/lib/format";
import type { Plan } from "../plan/plan";
import type { Estimate, EstimateRow, Model, Settings } from "../project";
import { describeOrder } from "../summary";

type Props = {
  plan: Plan; model: Model; settings: Settings; estimate: Estimate;
  onPrice: (key: EstimateRow["key"], price: number) => void;
};

const GRID = "grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 px-4 sm:grid-cols-[minmax(0,1fr)_7rem_7.5rem_8rem] sm:px-5";

export function EstimateCard({ onPrice, ...project }: Props) {
  const { rows, total, rafters, lath } = project.estimate;
  return (
    <Card title="Smeta" flush>
      <div className={`${GRID} hidden h-11 border-b border-line text-small text-muted sm:grid`} aria-hidden>
        <span>Nomi</span><span className="text-right">Soni</span><span className="text-right">Narxi, so'm</span><span className="text-right">Summa, so'm</span>
      </div>
      <ul>
        {rows.map((row) => <Row key={row.key} row={row} onPrice={(price) => onPrice(row.key, price)} />)}
      </ul>
      <div className="p-4 sm:p-5">
        <p className="flex flex-wrap items-baseline justify-between gap-x-4">
          <span className="text-muted">Jami, taxminan</span>
          <span><strong className="figure text-h1 text-gold-light">{formatNumber(total)}</strong> so'm</span>
        </p>
        <p className="mt-2 text-small text-muted">
          Ma'lumot uchun: stropila ≈ {formatNumber(Math.round(rafters))} m, reyka ≈ {formatNumber(Math.round(lath))} m. Ular narxga kirmagan.
        </p>
        <Actions {...project} />
      </div>
    </Card>
  );
}

function Row({ row: { name, quantity, unit, price, sum }, onPrice }: { row: EstimateRow; onPrice: (price: number) => void }) {
  const amount = `${formatDecimal(quantity, 1)} ${unit}`;
  return (
    <li className={`${GRID} border-b border-line/70 py-2.5`}>
      <span className="col-span-2 font-medium sm:col-span-1">{name}</span>
      <span className="num hidden text-right sm:block">{amount}</span>
      <span className="flex items-center gap-2">
        <span className="num text-muted sm:hidden">{amount} ×</span>
        <span className="w-28 sm:w-full"><NumberCell label={`${name}: narxi, so'm`} value={price} onChange={(next) => onPrice(next ?? 0)} /></span>
      </span>
      <span className="num text-right font-semibold">{formatNumber(sum)}</span>
    </li>
  );
}

function Actions({ plan, model, settings, estimate }: Omit<Props, "onPrice">) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(describeOrder(model, settings, estimate));
      toast("Buyurtma matni nusxalandi");
    } catch {
      toast("Brauzer nusxalashga ruxsat bermadi", "error");
    }
  }

  async function save() {
    setSaving(true);
    try {
      const { downloadEstimate } = await import("../estimate-pdf");
      await downloadEstimate({ plan, model, settings, estimate });
    } catch (error) {
      console.error(error);
      toast("PDF tayyorlanmadi. Qayta urinib ko'ring", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <Button variant="secondary" size="lg" loading={saving} onClick={save}>{!saving && <FileDown className="size-5" aria-hidden />}PDF yuklab olish</Button>
      <Button variant="secondary" size="lg" onClick={copy}><Copy className="size-5" aria-hidden />Buyurtmani nusxalash</Button>
    </div>
  );
}
