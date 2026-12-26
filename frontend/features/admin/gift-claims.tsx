"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { Gift } from "lucide-react";
import { useState } from "react";
import { CoinAmount } from "@/components/brand/coin";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CompactSelect } from "@/components/ui/compact-select";
import { type Column, ServerTable } from "@/components/ui/data-table";
import type { Option } from "@/components/ui/field";
import { SearchBar } from "@/components/ui/search-bar";
import { StatusBadge } from "@/components/ui/status-badge";
import { Toolbar } from "@/components/ui/toolbar";
import { $api } from "@/lib/api/query";
import type { ClaimSource, ClaimStatus, OrderingOf, StaffClaim } from "@/lib/api/types";
import { CLAIM_SOURCE, CLAIM_STATUS, optionsOf } from "@/lib/domain/labels";
import { formatDate } from "@/lib/format";
import { useList } from "@/lib/use-list";
import { type ClaimAction, ClaimDialog } from "./claim-dialog";

type Ordering = OrderingOf<"/api/v1/staff/gift-claims">;

/** Har holatda operator bosadigan tugmalar: rad etish va keyingi qadam */
const ACTIONS: Partial<Record<ClaimStatus, { action: ClaimAction; label: string }[]>> = {
  requested: [{ action: "reject", label: "Rad etish" }, { action: "approve", label: "Tasdiqlash" }],
  approved: [{ action: "cancel", label: "Bekor qilish" }, { action: "ready", label: "Tayyor" }],
  ready: [{ action: "cancel", label: "Bekor qilish" }, { action: "deliver", label: "Topshirish" }],
};

/** `open`: hali topshirilmagan, operator ishlaydigan so'rovlar */
type StatusFilter = ClaimStatus | "open";
const STATUS_OPTIONS: Option<StatusFilter>[] = [{ value: "open", label: "Ochiq so'rovlar" }, ...optionsOf(CLAIM_STATUS)];

export function GiftClaims() {
  const [status, setStatus] = useState<StatusFilter | "">("open");
  const [source, setSource] = useState<ClaimSource | "">("");
  const [dialog, setDialog] = useState<{ claim: StaffClaim; action: ClaimAction } | null>(null);
  const { state, params } = useList({ filters: { status, source }, ordering: "-created_at" as Ordering });
  const query = $api.useQuery("get", "/api/v1/staff/gift-claims", { params: { query: params } }, { placeholderData: keepPreviousData });

  const columns: Column<StaffClaim, Ordering>[] = [
    { key: "usta", header: "Usta", ordering: "usta_name", cell: (claim) => <span className="font-medium">{claim.usta_name}</span> },
    { key: "gift", header: "Sovg'a", ordering: "gift_name", wrap: true, cell: (claim) => <>{claim.gift_name}{claim.gift_name !== claim.original_gift_name && <span className="block text-small text-muted">{claim.original_gift_name} o'rniga</span>}</> },
    { key: "source", header: "Turi", from: 900, cell: (claim) => <span className="text-muted">{CLAIM_SOURCE[claim.source]}</span> },
    { key: "coins", header: "Coin", align: "right", from: 760, ordering: "coin_spent", cell: (claim) => claim.coin_spent ? <CoinAmount amount={claim.coin_spent} /> : <span className="text-muted">Bepul</span> },
    { key: "date", header: "Sana", align: "right", from: 960, ordering: "created_at", cell: (claim) => <span className="num text-muted">{formatDate(claim.requested_at ?? claim.created_at)}</span> },
    { key: "status", header: "Holat", from: 700, cell: (claim) => <StatusBadge {...CLAIM_STATUS[claim.status]} /> },
    {
      key: "actions", header: "", align: "right", cell: (claim) => {
        const actions = ACTIONS[claim.status];
        // Tor jadvalda "Holat" ustuni yo'q: yopilgan so'rovda tugmalar o'rnida holat turadi
        if (!actions) return <span className="@min-[700px]:hidden"><StatusBadge {...CLAIM_STATUS[claim.status]} /></span>;
        return (
          <span className="inline-flex flex-wrap justify-end gap-2 py-2 align-middle sm:flex-nowrap">
            {actions.map(({ action, label }, index) => (
              <Button key={action} size="sm" variant={index === 0 ? "danger" : "primary"} onClick={() => setDialog({ claim, action })}>{label}</Button>
            ))}
          </span>
        );
      },
    },
  ];

  return (
    <Card flush>
      <Toolbar>
        <SearchBar label="Usta yoki sovg'a" value={state.search} onChange={state.setSearch} />
        <CompactSelect label="Holat" emptyLabel="Barcha holatlar" options={STATUS_OPTIONS} value={status} onChange={setStatus} />
        <CompactSelect label="Turi" emptyLabel="Barcha turlar" options={optionsOf(CLAIM_SOURCE)} value={source} onChange={setSource} />
      </Toolbar>
      <ServerTable caption="Sovg'a so'rovlari" query={query} list={state} columns={columns} rowKey={(claim) => claim.id} emptyIcon={Gift} emptyTitle="So'rov yo'q" />
      {dialog && <ClaimDialog {...dialog} onClose={() => setDialog(null)} />}
    </Card>
  );
}
