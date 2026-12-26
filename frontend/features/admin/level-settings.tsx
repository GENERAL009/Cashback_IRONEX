"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { QueryView } from "@/components/ui/query-view";
import { Tabs } from "@/components/ui/tabs";
import { api } from "@/lib/api/client";
import { $api } from "@/lib/api/query";
import { useSession } from "@/lib/api/session";
import type { StaffLevel } from "@/lib/api/types";
import { type LevelRates, validateLevels } from "@/lib/domain/rules";
import { useAction } from "@/lib/use-action";
import { CashbackCalculator } from "./cashback-calculator";
import { GeneralSettings } from "./general-settings";
import { LevelTable } from "./level-table";
import { useLevels } from "./lists";

export type LevelDraft = LevelRates & Pick<StaffLevel, "id" | "color"> & { gift_ids: string[] };

const toDraft = ({ id, name, color, min_ball, rate_bps, category_rates, gifts }: StaffLevel): LevelDraft => ({
  id, name, color, min_ball, rate_bps,
  category_rates: Object.fromEntries(category_rates.map((rate) => [rate.category_id, rate.rate_bps])),
  gift_ids: gifts.map((gift) => gift.id),
});

/** Bo'sh mahsulot foizi yuborilmaydi: unda asosiy foiz ishlaydi */
const toBody = (levels: LevelDraft[]) => ({
  levels: levels.map(({ id, min_ball, rate_bps, gift_ids, category_rates }) => ({
    id, min_ball, gift_ids,
    rate_bps: rate_bps!,
    category_rates: Object.entries(category_rates).flatMap(([category_id, rate]) => (rate === null ? [] : [{ category_id, rate_bps: rate }])),
  })),
});

function LevelEditor({ saved, maxRateBps }: { saved: StaffLevel[]; maxRateBps: number }) {
  const { isAdmin } = useSession();
  const [draft, setDraft] = useState<LevelDraft[] | null>(null);
  const { run, pending } = useAction();
  const levels = draft ?? saved.map(toDraft);
  const error = validateLevels(levels, maxRateBps);

  async function save() {
    if (await run(() => api.PUT("/api/v1/staff/levels", { body: toBody(levels) }), "Foiz va bosqichlar saqlandi")) setDraft(null);
  }

  return (
    <div className="grid items-start gap-4 lg:gap-6 min-[1400px]:grid-cols-[1fr_19rem]">
      <Card flush>
        <LevelTable
          levels={levels}
          maxRateBps={maxRateBps}
          disabled={!isAdmin}
          onChange={(id, changes) => setDraft(levels.map((level) => (level.id === id ? { ...level, ...changes } : level)))}
        />
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line p-4 sm:px-5">
          <p className={error ? "text-error" : "text-muted"} role={error ? "alert" : undefined}>
            {error ?? "Mahsulot foizi bo'sh bo'lsa, asosiy foiz ishlaydi. O'zgarish eski zakazlarga ta'sir qilmaydi."}
          </p>
          {isAdmin && (
            <div className="ml-auto flex gap-3">
              <Button variant="ghost" disabled={!draft || pending} onClick={() => setDraft(null)}>Bekor qilish</Button>
              <Button disabled={!draft || error !== null} loading={pending} onClick={save}>Saqlash</Button>
            </div>
          )}
        </div>
      </Card>
      <CashbackCalculator levels={levels} />
    </div>
  );
}

function Levels() {
  const levels = useLevels();
  const settings = $api.useQuery("get", "/api/v1/staff/settings");
  return (
    <QueryView query={levels}>
      {(saved) => <QueryView query={settings}>{({ max_rate_bps: max }) => <LevelEditor saved={saved} maxRateBps={max} />}</QueryView>}
    </QueryView>
  );
}

export function LevelSettings() {
  const [tab, setTab] = useState<"levels" | "general">("levels");
  return (
    <>
      <PageHeader title="Foiz va bosqichlar" subtitle="Ustalar oladigan cashback foizi, bosqich chegaralari va umumiy qoidalar" />
      <Tabs label="Sozlamalar bo'limi" value={tab} onChange={setTab} tabs={[{ key: "levels", label: "Bosqichlar" }, { key: "general", label: "Umumiy" }]}>
        {tab === "levels" ? <Levels /> : <GeneralSettings />}
      </Tabs>
    </>
  );
}
