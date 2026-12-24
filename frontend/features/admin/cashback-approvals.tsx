"use client";

import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import { CoinAmount } from "@/components/brand/coin";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { type Column, DataTable } from "@/components/ui/data-table";
import { FilterSelect } from "@/components/ui/filter-select";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { Toolbar } from "@/components/ui/toolbar";
import { reviewCashback } from "@/lib/demo/actions";
import { useDemo } from "@/lib/demo/store";
import { APPROVAL_STATUS } from "@/lib/domain/labels";
import type { CashbackApproval } from "@/lib/domain/types";
import { formatDateTime, formatNumber } from "@/lib/format";
import { toOptions } from "@/lib/search";

type Review = { approval: CashbackApproval; status: "approved" | "rejected" };

export function CashbackApprovals() {
  const approvals = useDemo((state) => state.approvals);
  const ustas = useDemo((state) => state.ustas);
  const [status, setStatus] = useState("waiting");
  const [review, setReview] = useState<Review | null>(null);

  const ustaName = (approval: CashbackApproval) => ustas.find((usta) => usta.id === approval.ustaId)?.name ?? "";
  const rejecting = review?.status === "rejected";

  const columns: Column<CashbackApproval>[] = [
    { key: "usta", header: "Usta", sort: ustaName, cell: (item) => <span className="font-medium">{ustaName(item)}</span> },
    { key: "order", header: "Zakaz", from: "md", cell: (item) => <span className="num">{item.orderNumber}</span> },
    { key: "amount", header: "Summa, so'm", align: "right", from: "lg", sort: (item) => item.orderAmount, cell: (item) => <span className="num">{formatNumber(item.orderAmount)}</span> },
    { key: "coins", header: "Cashback", align: "right", sort: (item) => item.coins, cell: (item) => <CoinAmount amount={item.coins} /> },
    { key: "reason", header: "To'xtash sababi", from: "sm", wrap: true, cell: (item) => <span className="text-muted">{item.reason}</span> },
    { key: "date", header: "Vaqt", from: "xl", sort: (item) => item.createdAt, cell: (item) => <span className="num text-muted">{formatDateTime(item.createdAt)}</span> },
    {
      key: "actions", header: "Qaror", align: "right", cell: (item) => item.status === "waiting" ? (
        <span className="inline-flex flex-wrap justify-end gap-2 py-2 align-middle sm:flex-nowrap">
          <Button size="sm" variant="danger" onClick={() => setReview({ approval: item, status: "rejected" })}>Rad etish</Button>
          <Button size="sm" onClick={() => setReview({ approval: item, status: "approved" })}>Tasdiqlash</Button>
        </span>
      ) : <StatusBadge tone={APPROVAL_STATUS[item.status].tone}>{APPROVAL_STATUS[item.status].text}</StatusBadge>,
    },
  ];

  return (
    <>
      <PageHeader
        title="Cashback tasdiqlari"
        subtitle="1 000 000 coindan katta yoki shubhali cashback shu yerda to'xtaydi"
        actions={<ButtonLink href="/admin/sozlamalar" variant="secondary">Foiz va bosqichlar</ButtonLink>}
      />
      <Card flush>
        <Toolbar>
          <FilterSelect label="Holat" allLabel="Barcha holatlar" options={toOptions(APPROVAL_STATUS)} value={status} onChange={setStatus} />
        </Toolbar>
        <DataTable
          caption="Cashback tasdiqlari"
          columns={columns}
          rows={approvals.filter((item) => !status || item.status === status)}
          rowKey={(item) => item.id}
          emptyIcon={ShieldCheck}
          emptyTitle="Tasdiq kutayotgan cashback yo'q"
          emptyText="Yangi katta yoki shubhali cashback paydo bo'lsa, shu yerga tushadi."
        />
      </Card>
      {review && (
        <ConfirmationDialog
          open
          onClose={() => setReview(null)}
          title={rejecting ? "Cashback rad etilsinmi?" : "Cashback tasdiqlansinmi?"}
          description={<>{ustaName(review.approval)}, zakaz {review.approval.orderNumber}: <strong className="num text-ink">{formatNumber(review.approval.coins)}</strong> coin {rejecting ? "yozilmaydi." : "ustaning kutilayotgan balansiga yoziladi."}</>}
          confirmLabel={rejecting ? "Rad etish" : "Tasdiqlash"}
          danger={rejecting}
          success={rejecting ? "Cashback rad etildi" : "Cashback tasdiqlandi"}
          onConfirm={() => reviewCashback(review.approval.id, review.status)}
        />
      )}
    </>
  );
}
