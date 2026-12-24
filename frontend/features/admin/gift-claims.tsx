"use client";

import { Gift as GiftIcon } from "lucide-react";
import { useState } from "react";
import { CoinAmount } from "@/components/brand/coin";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Input } from "@/components/ui/field";
import { FilterSelect } from "@/components/ui/filter-select";
import { SearchBar } from "@/components/ui/search-bar";
import { StatusBadge } from "@/components/ui/status-badge";
import { Toolbar } from "@/components/ui/toolbar";
import { deliverClaim, setClaimStatus } from "@/lib/demo/actions";
import { useDemo } from "@/lib/demo/store";
import { CLAIM_SOURCE, CLAIM_STATUS } from "@/lib/domain/labels";
import type { ClaimStatus, GiftClaim } from "@/lib/domain/types";
import { formatDate } from "@/lib/format";
import { matches, toOptions } from "@/lib/search";

/** Har bir holatda operator bosadigan asosiy tugma */
const NEXT: Partial<Record<ClaimStatus, { status: ClaimStatus; label: string; text: string; success: string }>> = {
  requested: { status: "approved", label: "Tasdiqlash", text: "Usta sovg'asi tasdiqlangani haqida xabar oladi.", success: "So'rov tasdiqlandi" },
  approved: { status: "ready", label: "Tayyor", text: "Sovg'a ofisda ekanini tasdiqlang. Ustaga 6 xonali olib ketish kodi va QR yuboriladi.", success: "Olib ketish kodi yuborildi" },
  ready: { status: "delivered", label: "Topshirish", text: "Ustadan 6 xonali kodni so'rang yoki QR kodini skanerlang.", success: "Sovg'a topshirildi" },
};

type Change = { claim: GiftClaim; status: ClaimStatus };

export function GiftClaims() {
  const claims = useDemo((state) => state.claims);
  const ustas = useDemo((state) => state.ustas);
  const gifts = useDemo((state) => state.gifts);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [change, setChange] = useState<Change | null>(null);
  const [code, setCode] = useState("");

  const ustaName = (claim: GiftClaim) => ustas.find((usta) => usta.id === claim.ustaId)?.name ?? "";
  const giftName = (claim: GiftClaim) => gifts.find((gift) => gift.id === claim.giftId)?.name ?? "O'chirilgan sovg'a";

  function open(claim: GiftClaim, next: ClaimStatus) {
    setCode("");
    setChange({ claim, status: next });
  }

  const columns: Column<GiftClaim>[] = [
    { key: "usta", header: "Usta", sort: ustaName, cell: (claim) => <span className="font-medium">{ustaName(claim)}</span> },
    { key: "gift", header: "Sovg'a", sort: giftName, cell: giftName },
    { key: "source", header: "Turi", from: "lg", cell: (claim) => <span className="text-muted">{CLAIM_SOURCE[claim.source]}</span> },
    { key: "coins", header: "Coin", align: "right", from: "md", sort: (claim) => claim.coinSpent, cell: (claim) => claim.coinSpent ? <CoinAmount amount={claim.coinSpent} /> : <span className="text-muted">Bepul</span> },
    { key: "date", header: "Sana", align: "right", from: "xl", sort: (claim) => claim.createdAt, cell: (claim) => <span className="num text-muted">{formatDate(claim.createdAt)}</span> },
    { key: "status", header: "Holat", from: "sm", cell: (claim) => <StatusBadge tone={CLAIM_STATUS[claim.status].tone}>{CLAIM_STATUS[claim.status].text}</StatusBadge> },
    {
      key: "actions", header: "", align: "right", cell: (claim) => {
        const next = NEXT[claim.status];
        return next && (
          <span className="inline-flex flex-wrap justify-end gap-2 py-2 align-middle sm:flex-nowrap">
            {claim.status !== "ready" && <Button size="sm" variant="danger" onClick={() => open(claim, "rejected")}>Rad etish</Button>}
            <Button size="sm" onClick={() => open(claim, next.status)}>{next.label}</Button>
          </span>
        );
      },
    },
  ];

  const rejecting = change?.status === "rejected";
  const next = change && NEXT[change.claim.status];
  const delivering = change?.status === "delivered";

  return (
    <Card flush>
      <Toolbar>
        <SearchBar label="Usta yoki sovg'a" value={query} onChange={setQuery} />
        <FilterSelect label="Holat" allLabel="Barcha holatlar" options={toOptions(CLAIM_STATUS)} value={status} onChange={setStatus} />
      </Toolbar>
      <DataTable
        caption="Sovg'a so'rovlari"
        columns={columns}
        rows={claims.filter((claim) => (!status || claim.status === status) && matches(query, [ustaName(claim), giftName(claim)]))}
        rowKey={(claim) => claim.id}
        emptyIcon={GiftIcon}
        emptyTitle="So'rov yo'q"
      />
      {change && next && (
        <ConfirmationDialog
          open
          onClose={() => setChange(null)}
          title={rejecting ? "So'rov rad etilsinmi?" : `${giftName(change.claim)}: ${next.label.toLowerCase()}`}
          description={<><strong className="text-ink">{ustaName(change.claim)}</strong>. {rejecting ? "Sarflangan coin ustaga, sovg'a omborga qaytadi." : next.text}</>}
          confirmLabel={rejecting ? "Rad etish" : next.label}
          danger={rejecting}
          success={rejecting ? "So'rov rad etildi" : next.success}
          onConfirm={() => delivering ? deliverClaim(change.claim.id, code) : setClaimStatus(change.claim.id, change.status)}
        >
          {delivering && (
            <Input
              label="Olib ketish kodi"
              inputMode="numeric"
              autoComplete="off"
              placeholder="000 000"
              className="num text-h2 font-bold tracking-widest text-ink"
              value={code.replace(/(\d{3})(?=\d)/, "$1 ")}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            />
          )}
        </ConfirmationDialog>
      )}
    </Card>
  );
}
