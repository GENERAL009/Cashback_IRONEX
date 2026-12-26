"use client";

import type { Dispatch } from "react";
import { Card } from "@/components/ui/card";
import { RangeInput, Segmented } from "@/components/ui/field";
import { DecimalInput } from "@/components/ui/number-input";
import { formatDecimal } from "@/lib/format";
import { type Plan, slopeCount } from "../plan/plan";
import type { PlanAction } from "../plan/use-plan";
import type { House } from "../project";

type Props = { plan: Plan; dispatch: Dispatch<PlanAction>; house: House; /** Eng uzun qiyalik, karnizi bilan */ slopeLength: number; onChange: (changes: Partial<House>) => void };

export function RoofOptions({ plan, dispatch, house, slopeLength, onChange }: Props) {
  const { mansard } = house;
  const changeMansard = (changes: Partial<House["mansard"]>) => onChange({ mansard: { ...mansard, ...changes } });
  return (
    <Card title="2. Tom">
      <div className="space-y-4">
        <Segmented
          label="Tom turi"
          value={mansard.enabled ? "mansard" : "simple"}
          onChange={(value) => changeMansard({ enabled: value === "mansard" })}
          options={[{ value: "simple", label: "Oddiy" }, { value: "mansard", label: "Mansard", disabled: plan.shed }]}
        />
        <div>
          <Segmented
            label="Qiyaliklar soni"
            value={plan.closed ? slopeCount(plan) : null}
            onChange={(count) => dispatch({ type: "slopes", count })}
            options={[1, 2, 3, 4].map((count) => ({ value: count, label: String(count), disabled: !plan.closed || (count === 1 && mansard.enabled) }))}
          />
          <p className="mt-2 text-small text-muted">Bitta devordan qiyalikni olish uchun uni rejada bosing. Mansard kamida 2 qiyalikli bo'ladi.</p>
        </div>
        <RangeInput label="Qiyalik" text={`${house.pitch}°`} min={10} max={45} value={house.pitch} onChange={(pitch) => onChange({ pitch })} />
        {!mansard.enabled && (
          <div>
            <Segmented
              label="List uzunligi hisobi"
              value={house.roofLength}
              onChange={(roofLength) => onChange({ roofLength })}
              options={[{ value: "plan", label: "Uy eni ÷ 2" }, { value: "real", label: "Qiyalik bilan" }]}
            />
            <p className="mt-2 text-small text-muted">
              {house.roofLength === "plan"
                ? `Taxminiy hisob: qiyalik va karniz qo'shilmagan. Ular bilan eng uzun qiyalik ${formatDecimal(slopeLength)} m chiqadi.`
                : "Tomning haqiqiy uzunligi: qiyalik va karniz ham qo'shilgan."}
            </p>
          </div>
        )}
        {mansard.enabled && (
          <div className="grid grid-cols-2 items-end gap-3 rounded-md border border-line bg-surface/50 p-3.5">
            <DecimalInput label="Pastki qism balandligi, m" min={0.3} max={10} value={mansard.height} onChange={(height) => changeMansard({ height })} />
            <DecimalInput label="Pastki qism qiyaligi, °" min={45} max={80} value={mansard.pitch} onChange={(pitch) => changeMansard({ pitch })} />
          </div>
        )}
      </div>
    </Card>
  );
}
