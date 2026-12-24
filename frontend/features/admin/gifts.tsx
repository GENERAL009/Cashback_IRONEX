"use client";

import { useState } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs } from "@/components/ui/tabs";
import { useDemo } from "@/lib/demo/store";
import { GiftCatalog } from "./gift-catalog";
import { GiftClaims } from "./gift-claims";
import { LevelRewards } from "./level-rewards";

type Tab = "claims" | "catalog" | "levels";

export function GiftsAdmin() {
  const waiting = useDemo((state) => state.claims).filter((claim) => claim.status === "requested").length;
  const [tab, setTab] = useState<Tab>("claims");
  return (
    <>
      <PageHeader title="Sovg'alar" subtitle={waiting ? `${waiting} ta yangi so'rov` : "Yangi so'rov yo'q"} />
      <Tabs label="Sovg'alar bo'limi" value={tab} onChange={setTab} tabs={[{ key: "claims", label: "So'rovlar" }, { key: "catalog", label: "Katalog" }, { key: "levels", label: "Bosqichlar" }]}>
        {tab === "claims" && <GiftClaims />}
        {tab === "catalog" && <GiftCatalog />}
        {tab === "levels" && <LevelRewards />}
      </Tabs>
    </>
  );
}
