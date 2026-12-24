"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs } from "@/components/ui/tabs";
import { useSession } from "@/lib/api/session";
import { saveLevels } from "@/lib/demo/actions";
import { useDemo } from "@/lib/demo/store";
import { validateLevels } from "@/lib/domain/rules";
import type { Level } from "@/lib/domain/types";
import { useAction } from "@/lib/use-action";
import { CashbackCalculator } from "./cashback-calculator";
import { LevelTable } from "./level-table";
import { ServerLevels } from "./server-levels";

function DemoLevels() {
  const saved = useDemo((state) => state.levels);
  const gifts = useDemo((state) => state.gifts);
  const [draft, setDraft] = useState<Level[] | null>(null);
  const { run, pending } = useAction();
  const levels = draft ?? saved;
  const error = validateLevels(levels);

  async function save() {
    if (await run(() => saveLevels(levels), "Foiz va bosqichlar saqlandi")) setDraft(null);
  }

  return (
    <div className="grid items-start gap-4 lg:gap-6 min-[1400px]:grid-cols-[1fr_19rem]">
      <Card flush>
        <LevelTable
          levels={levels}
          gifts={gifts}
          onChange={(key, changes) => setDraft(levels.map((level) => (level.key === key ? { ...level, ...changes } : level)))}
        />
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line p-4 sm:px-5">
          <p className={error ? "text-error" : "text-muted"} role={error ? "alert" : undefined}>
            {error ?? "Mahsulot foizi bo'sh bo'lsa, asosiy foiz ishlaydi. O'zgarish eski zakazlarga ta'sir qilmaydi."}
          </p>
          <div className="ml-auto flex gap-3">
            <Button variant="ghost" disabled={!draft || pending} onClick={() => setDraft(null)}>Bekor qilish</Button>
            <Button disabled={!draft || error !== null} loading={pending} onClick={save}>Saqlash</Button>
          </div>
        </div>
      </Card>
      <CashbackCalculator levels={levels} />
    </div>
  );
}

export function LevelSettings() {
  const { user } = useSession();
  const [source, setSource] = useState<"demo" | "server">("demo");
  return (
    <>
      <PageHeader title="Foiz va bosqichlar" subtitle="Ustalar oladigan cashback foizi va bosqich chegaralari" />
      {user ? (
        <Tabs label="Ma'lumot manbasi" value={source} onChange={setSource} tabs={[{ key: "demo", label: "Namuna" }, { key: "server", label: "Server" }]}>
          {source === "demo" ? <DemoLevels /> : <Card flush><ServerLevels /></Card>}
        </Tabs>
      ) : <DemoLevels />}
    </>
  );
}
