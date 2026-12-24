"use client";

import { useState } from "react";
import { CoinAmount } from "@/components/brand/coin";
import { UstaHeader } from "@/components/layout/usta-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { Tabs } from "@/components/ui/tabs";
import { findMe } from "@/lib/demo/actions";
import { useDemo } from "@/lib/demo/store";
import { TransactionList } from "./transaction-list";

type Filter = "all" | "in" | "out";

export function History() {
  const transactions = useDemo((state) => state.transactions);
  const me = useDemo(findMe);
  const [filter, setFilter] = useState<Filter>("all");
  const visible = transactions.filter(({ amount }) => filter === "all" || (filter === "in" ? amount > 0 : amount < 0));

  return (
    <>
      <UstaHeader title="Tarix" back="/kabinet" />
      <p className="mb-4 flex items-center gap-2 text-muted">Balans: <CoinAmount amount={me.balance} className="text-ink" /></p>
      <Tabs label="Harakat turi" value={filter} onChange={setFilter} tabs={[{ key: "all", label: "Hammasi" }, { key: "in", label: "Kirim" }, { key: "out", label: "Chiqim" }]}>
        <Card flush>
          {visible.length ? <TransactionList transactions={visible} /> : <EmptyState title="Harakat yo'q" />}
        </Card>
      </Tabs>
    </>
  );
}
