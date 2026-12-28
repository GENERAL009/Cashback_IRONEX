"use client";

import { Copy, FileDown } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { formatDecimal, formatNumber } from "@/lib/format";
import type { Plan } from "../plan/plan";
import type { Estimate, Model, Settings } from "../project";
import { describeOrder } from "../summary";

type Props = {
  plan: Plan; model: Model; settings: Settings; estimate: Estimate;
  requestLabel: string;
  onRequest: () => void;
};

/** Kerakli mahsulotlar va soni. Narx ko'rsatilmaydi: uni operator arizadan keyin hisoblaydi. */
export function EstimateCard({ requestLabel, onRequest, ...project }: Props) {
  const { rows, rafters, lath } = project.estimate;
  return (
    <Card title="Kerakli mahsulotlar" flush>
      <ul>
        {rows.map(({ key, name, quantity, unit }) => (
          <li key={key} className="flex items-baseline justify-between gap-4 border-b border-line/70 px-4 py-3 sm:px-5">
            <span className="font-medium">{name}</span>
            <span className="num shrink-0 whitespace-nowrap font-semibold">{formatDecimal(quantity, 1)} {unit}</span>
          </li>
        ))}
      </ul>
      <div className="p-4 sm:p-5">
        <p className="text-small text-muted">
          Ma'lumot uchun: stropila ≈ {formatNumber(Math.round(rafters))} m, reyka ≈ {formatNumber(Math.round(lath))} m. Ular ro'yxatga kirmagan.
        </p>
        <Button size="lg" block className="mt-4" onClick={onRequest}>{requestLabel}</Button>
        <Actions {...project} />
      </div>
    </Card>
  );
}

function Actions({ plan, model, settings, estimate }: Omit<Props, "requestLabel" | "onRequest">) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(describeOrder(model, settings, estimate));
      toast("Ro'yxat nusxalandi");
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
    <div className="mt-3 grid gap-3 sm:grid-cols-2">
      <Button variant="secondary" size="lg" loading={saving} onClick={save}>{!saving && <FileDown className="size-5" aria-hidden />}PDF yuklab olish</Button>
      <Button variant="secondary" size="lg" onClick={copy}><Copy className="size-5" aria-hidden />Ro'yxatni nusxalash</Button>
    </div>
  );
}
