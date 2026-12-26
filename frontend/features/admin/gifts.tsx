"use client";

import { useState } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs } from "@/components/ui/tabs";
import { GiftCatalog } from "./gift-catalog";
import { GiftClaims } from "./gift-claims";

type Tab = "claims" | "catalog";

export function GiftsAdmin() {
  const [tab, setTab] = useState<Tab>("claims");
  return (
    <>
      <PageHeader title="Sovg'alar" subtitle="Ustalar so'rovlari va do'kon tovarlari" />
      <Tabs label="Sovg'alar bo'limi" value={tab} onChange={setTab} tabs={[{ key: "claims", label: "So'rovlar" }, { key: "catalog", label: "Katalog" }]}>
        {tab === "claims" && <GiftClaims />}
        {tab === "catalog" && <GiftCatalog />}
      </Tabs>
    </>
  );
}
