"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { useState } from "react";
import { CoinAmount } from "@/components/brand/coin";
import { UstaHeader } from "@/components/layout/usta-header";
import { Card } from "@/components/ui/card";
import { ServerList } from "@/components/ui/server-list";
import { EmptyState } from "@/components/ui/states";
import { Tabs } from "@/components/ui/tabs";
import { $api, useMe } from "@/lib/api/query";
import { useList } from "@/lib/use-list";
import { TransactionList } from "./transaction-list";

type Direction = "" | "in" | "out";

export function History() {
  const { data: me } = useMe();
  const [direction, setDirection] = useState<Direction>("");
  const { state, params } = useList({ filters: { direction } });
  const query = $api.useQuery("get", "/api/v1/usta/wallet/entries", { params: { query: params } }, { placeholderData: keepPreviousData });

  return (
    <>
      <UstaHeader title="Tarix" back="/kabinet" />
      <p className="mb-4 flex min-h-6 items-center gap-2 text-muted">Balans: {me && <CoinAmount amount={me.coin_balance} className="text-ink" />}</p>
      <Tabs label="Harakat turi" value={direction} onChange={setDirection} tabs={[{ key: "", label: "Hammasi" }, { key: "in", label: "Kirim" }, { key: "out", label: "Chiqim" }]}>
        <Card flush>
          <ServerList query={query} list={state} empty={<EmptyState title="Harakat yo'q" />}>
            {(entries) => <TransactionList transactions={entries} />}
          </ServerList>
        </Card>
      </Tabs>
    </>
  );
}
