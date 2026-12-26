"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { Undo2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CompactSelect } from "@/components/ui/compact-select";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { type Column, ServerTable } from "@/components/ui/data-table";
import { ReasonDialog } from "@/components/ui/reason-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { Toolbar } from "@/components/ui/toolbar";
import { api } from "@/lib/api/client";
import { $api } from "@/lib/api/query";
import { useSession } from "@/lib/api/session";
import type { OrderReturn, ReturnStatus } from "@/lib/api/types";
import { optionsOf, RETURN_STATUS } from "@/lib/domain/labels";
import { formatDate, formatNumber } from "@/lib/format";
import { useList } from "@/lib/use-list";

type Review = { item: OrderReturn; approve: boolean };

function ReviewDialog({ review: { item, approve }, onClose }: { review: Review; onClose: () => void }) {
  const params = { path: { return_id: item.id } };
  const what = `${item.order_number}, ${formatNumber(item.amount)} so'm.`;
  if (!approve) {
    return <ReasonDialog onClose={onClose} title="Qaytarish rad etilsinmi?" description={`${what} Ustaga berilgan coin o'zi kamaymaydi, kerak bo'lsa uni Coin berish bo'limida qaytarib oling.`} confirmLabel="Rad etish" danger success="Qaytarish rad etildi" onConfirm={(reason) => api.POST("/api/v1/staff/returns/{return_id}/reject", { params, body: { reason } })} />;
  }
  return <ConfirmationDialog open onClose={onClose} title="Qaytarish tasdiqlansinmi?" description={what} confirmLabel="Tasdiqlash" success="Qaytarish tasdiqlandi" onConfirm={() => api.POST("/api/v1/staff/returns/{return_id}/approve", { params })} />;
}

export function Returns() {
  const { isAdmin } = useSession();
  const [status, setStatus] = useState<ReturnStatus | "">("requested");
  const [review, setReview] = useState<Review | null>(null);
  const { state, params } = useList({ filters: { status } });
  const query = $api.useQuery("get", "/api/v1/staff/returns", { params: { query: params } }, { placeholderData: keepPreviousData });

  const columns: Column<OrderReturn>[] = [
    { key: "order", header: "Zakaz", cell: (item) => <span className="num font-medium">{item.order_number}</span> },
    { key: "amount", header: "Summa, so'm", align: "right", cell: (item) => <span className="num">{formatNumber(item.amount)}</span> },
    { key: "reason", header: "Sabab", from: 590, wrap: true, cell: (item) => <span className="text-muted">{item.reason}</span> },
    { key: "operator", header: "So'ragan", from: 760, cell: (item) => item.requested_by },
    { key: "date", header: "Sana", from: 900, cell: (item) => <span className="num text-muted">{formatDate(item.created_at)}</span> },
    {
      key: "actions", header: "Holat", align: "right", cell: (item) => item.status === "requested" && isAdmin ? (
        <span className="inline-flex flex-wrap justify-end gap-2 py-2 align-middle sm:flex-nowrap">
          <Button size="sm" variant="danger" onClick={() => setReview({ item, approve: false })}>Rad etish</Button>
          <Button size="sm" onClick={() => setReview({ item, approve: true })}>Tasdiqlash</Button>
        </span>
      ) : <StatusBadge {...RETURN_STATUS[item.status]} />,
    },
  ];

  return (
    <Card flush>
      <Toolbar>
        <CompactSelect label="Holat" emptyLabel="Barcha holatlar" options={optionsOf(RETURN_STATUS)} value={status} onChange={setStatus} />
      </Toolbar>
      <ServerTable caption="Qaytarish so'rovlari" query={query} list={state} columns={columns} rowKey={(item) => item.id} emptyIcon={Undo2} emptyTitle="Qaytarish so'rovi yo'q" emptyText="So'rov bajarilgan zakaz kartasidan yuboriladi." />
      {review && <ReviewDialog review={review} onClose={() => setReview(null)} />}
    </Card>
  );
}
