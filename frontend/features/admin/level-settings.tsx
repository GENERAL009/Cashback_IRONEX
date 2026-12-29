"use client";

import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { NumberInput } from "@/components/ui/number-input";
import { PageHeader } from "@/components/ui/page-header";
import { QueryView } from "@/components/ui/query-view";
import { Tabs } from "@/components/ui/tabs";
import { api } from "@/lib/api/client";
import { useSession } from "@/lib/api/session";
import type { StaffLevel } from "@/lib/api/types";
import { validateLevels } from "@/lib/domain/rules";
import { useAction } from "@/lib/use-action";
import { useForm } from "@/lib/use-form";
import { GeneralSettings } from "./general-settings";
import { LevelTable } from "./level-table";
import { useLevels, useSettings } from "./lists";
import { ProductSettings } from "./product-settings";

/** Chegaralar serverdagi bilan bir xil: backend/modules/backoffice/api.py */
const PERIODS = [
  { key: "level_window_days", label: "So'nggi necha kunda olingan coin hisoblanadi", min: 7, max: 730 },
  { key: "level_drop_days", label: "Keyingi pasayishgacha necha kun", min: 1, max: 365 },
] as const;
type Periods = Record<(typeof PERIODS)[number]["key"], number | null>;

function SaveRow({ changed, invalid, pending, onReset }: { changed: boolean; invalid?: boolean; pending: boolean; onReset: () => void }) {
  return (
    <div className="flex justify-end gap-3">
      <Button variant="ghost" disabled={!changed || pending} onClick={onReset}>Bekor qilish</Button>
      <Button type="submit" disabled={!changed || invalid} loading={pending}>Saqlash</Button>
    </div>
  );
}

function Limits({ saved }: { saved: StaffLevel[] }) {
  const { isAdmin } = useSession();
  const [draft, setDraft] = useState<StaffLevel[] | null>(null);
  const { run, pending } = useAction();
  const levels = draft ?? saved;
  const error = validateLevels(levels);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!draft || error) return;
    const body = { levels: draft.map(({ id, min_coins }) => ({ id, min_coins })) };
    if (await run(() => api.PUT("/api/v1/staff/levels", { body }), "Bosqichlar saqlandi")) setDraft(null);
  }

  return (
    <Card title="Bosqich chegaralari" flush>
      <form onSubmit={save} noValidate>
        <LevelTable
          levels={levels}
          disabled={!isAdmin}
          onChange={(id, min_coins) => setDraft(levels.map((level) => (level.id === id ? { ...level, min_coins } : level)))}
        />
        <div className="space-y-4 border-t border-line p-4 sm:px-5">
          <p className={error ? "text-error" : "text-muted"} role={error ? "alert" : undefined}>
            {error ?? "Bosqich faqat ko'rinish, foiz yoki imtiyoz bermaydi. Chegara o'zgarsa, hamma ustaning bosqichi darhol qayta hisoblanadi."}
          </p>
          {isAdmin && <SaveRow changed={draft !== null} invalid={error !== null} pending={pending} onReset={() => setDraft(null)} />}
        </div>
      </form>
    </Card>
  );
}

function validatePeriods(values: Periods) {
  const wrong = PERIODS.filter(({ key, min, max }) => values[key] === null || values[key] < min || values[key] > max);
  return Object.fromEntries(wrong.map(({ key, min, max }) => [key, `${min} dan ${max} gacha`])) as Partial<Record<keyof Periods, string>>;
}

function PeriodForm({ saved }: { saved: Periods }) {
  const { isAdmin } = useSession();
  const { values, errors, set, handle } = useForm(saved, validatePeriods);
  const { run, pending } = useAction();
  const submit = handle(async (body) => {
    // Tekshiruvdan o'tgan: bo'sh qiymat yo'q
    await run(() => api.PATCH("/api/v1/staff/settings", { body: body as Record<keyof Periods, number> }), "Hisoblash davri saqlandi");
  });
  return (
    <Card title="Hisoblash davri">
      <form onSubmit={submit} noValidate className="space-y-4">
        {PERIODS.map(({ key, label }) => (
          <NumberInput key={key} label={label} value={values[key]} error={errors[key]} disabled={!isAdmin} onChange={(days) => set(key, days)} />
        ))}
        <p className="text-muted">Coin olgan usta darhol ko'tariladi. Olmasa, bosqichi bittadan tushib boradi. Sarflangan coin ta'sir qilmaydi.</p>
        {isAdmin && (
          <SaveRow
            changed={PERIODS.some(({ key }) => values[key] !== saved[key])}
            pending={pending}
            onReset={() => PERIODS.forEach(({ key }) => set(key, saved[key]))}
          />
        )}
      </form>
    </Card>
  );
}

function Levels() {
  const levels = useLevels();
  const settings = useSettings();
  return (
    <div className="grid items-start gap-4 lg:gap-6 xl:grid-cols-[1fr_24rem]">
      <QueryView query={levels}>{(saved) => <Limits saved={saved} />}</QueryView>
      <QueryView query={settings}>
        {({ level_window_days, level_drop_days }) => <PeriodForm key={`${level_window_days} ${level_drop_days}`} saved={{ level_window_days, level_drop_days }} />}
      </QueryView>
    </div>
  );
}

export function LevelSettings() {
  const [tab, setTab] = useState<"levels" | "products" | "general">("levels");
  return (
    <>
      <PageHeader title="Sozlamalar" subtitle="Bosqich chegaralari, mahsulot foizlari va umumiy qoidalar" />
      <Tabs label="Sozlamalar bo'limi" value={tab} onChange={setTab} tabs={[{ key: "levels", label: "Bosqichlar" }, { key: "products", label: "Mahsulotlar" }, { key: "general", label: "Umumiy" }]}>
        {tab === "levels" ? <Levels /> : tab === "products" ? <ProductSettings /> : <GeneralSettings />}
      </Tabs>
    </>
  );
}
