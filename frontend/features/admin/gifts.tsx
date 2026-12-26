"use client";

import { useState } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs } from "@/components/ui/tabs";
import { GiftCatalog } from "./gift-catalog";
import { GiftClaims } from "./gift-claims";
import { LevelRewards } from "./level-rewards";

type Tab = "claims" | "catalog" | "levels";

export function GiftsAdmin() {
  const [tab, setTab] = useState<Tab>("claims");
  return (
    <>
      <PageHeader title="Sovg'alar" subtitle="Ustalar so'rovlari, do'kon tovarlari va bosqich sovg'alari" />
      <Tabs label="Sovg'alar bo'limi" value={tab} onChange={setTab} tabs={[{ key: "claims", label: "So'rovlar" }, { key: "catalog", label: "Katalog" }, { key: "levels", label: "Bosqichlar" }]}>
        {tab === "claims" && <GiftClaims />}
        {tab === "catalog" && <GiftCatalog />}
        {tab === "levels" && <LevelRewards />}
      </Tabs>
    </>
  );
}
