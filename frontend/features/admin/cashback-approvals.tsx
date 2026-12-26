"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import { CoinAmount } from "@/components/brand/coin";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, DetailList } from "@/components/ui/card";
import { CompactSelect } from "@/components/ui/compact-select";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { type Column, ServerTable } from "@/components/ui/data-table";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { PhoneLink } from "@/components/ui/phone-link";
import { ReasonDialog } from "@/components/ui/reason-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { Toolbar } from "@/components/ui/toolbar";
import { api } from "@/lib/api/client";
import { $api } from "@/lib/api/query";
import { useSession } from "@/lib/api/session";
import type { Cashback, CashbackStatus } from "@/lib/api/types";
import { APPROVAL_REASON, CASHBACK_STATUS, optionsOf } from "@/lib/domain/labels";
import { formatDate, formatNumber, formatRate } from "@/lib/format";
import { useList } from "@/lib/use-list";

type Dialog = { kind: "view" | "approve" | "reject"; item: Cashback };

const reasonsOf = ({ approval_reasons: reasons }: Cashback) => reasons.map((reason) => APPROVAL_REASON[reason] ?? reason).join(", ");

function ReviewDialog({ kind, item, onClose }: Dialog & { onClose: () => void }) {
  const params = { path: { cashback_id: item.id } };
  const coins = <strong className="num text-ink">{formatNumber(item.coin_amount)}</strong>;
  if (kind === "reject") {
    return <ReasonDialog onClose={onClose} title="Cashback rad etilsinmi?" description={<>{item.usta_name}, zakaz {item.order_number}: {coins} coin yozilmaydi.</>} confirmLabel="Rad etish" danger success="Cashback rad etildi" onConfirm={(reason) => api.POST("/api/v1/staff/cashbacks/{cashback_id}/reject", { params, body: { reason } })} />;
  }
  return <ConfirmationDialog open onClose={onClose} title="Cashback tasdiqlansinmi?" description={<>{item.usta_name}, zakaz {item.order_number}: {coins} coin ustaning kutilayotgan balansiga yoziladi.</>} confirmLabel="Tasdiqlash" success="Cashback tasdiqlandi" onConfirm={() => api.POST("/api/v1/staff/cashbacks/{cashback_id}/approve", { params })} />;
}

/** Coin qaysi mahsulotdan va qaysi foizda chiqqani */
function CashbackModal({ item, onClose }: { item: Cashback; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} title={`Cashback: ${item.order_number}`}>
      <DetailList
        items={[
          ["Holat", <StatusBadge key="status" {...CASHBACK_STATUS[item.status]} />],
          ["Usta", item.usta_name],
          ["Telefon", <PhoneLink key="phone" phone={item.usta_phone} />],
          ["Mijoz", item.client_name],
          ["Zakaz summasi", <span key="amount" className="num">{formatNumber(item.order_amount)} so'm</span>],
          ["Bosqich", item.level_name],
          ["Ball", <span key="ball" className="num">{formatNumber(item.ball_amount)}</span>],
          ...(item.approval_reasons.length ? [["To'xtash sababi", reasonsOf(item)] as [string, string]] : []),
          ...(item.cancel_reason ? [["Bekor qilish sababi", item.cancel_reason] as [string, string]] : []),
          ["Hamyonga o'tadi", <span key="release" className="num">{formatDate(item.released_at ?? item.release_at)}</span>],
        ]}
      />
      <h3 className="mb-1 mt-5 font-semibold">Hisob</h3>
      <ul className="divide-y divide-line">
        {item.lines.map((line) => (
          <li key={line.order_item_id} className="flex min-h-12 items-center justify-between gap-4 py-2">
            <span>{line.title}<span className="num block text-small text-muted">{formatNumber(line.base_amount)} so'mdan {formatRate(line.rate_bps + line.promo_bps)}{line.promo_bps > 0 && ", promokod bilan"}</span></span>
            <CoinAmount amount={line.coin_amount} />
          </li>
        ))}
        <li className="flex min-h-12 items-center justify-between gap-4 font-semibold"><span>Jami</span><CoinAmount amount={item.coin_amount} className="text-h3" /></li>
      </ul>
    </Modal>
  );
}

export function CashbackApprovals() {
  const { isAdmin } = useSession();
  const { data: settings } = $api.useQuery("get", "/api/v1/staff/settings");
  const [status, setStatus] = useState<CashbackStatus | "">("needs_approval");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const { state, params } = useList({ filters: { status } });
  const query = $api.useQuery("get", "/api/v1/staff/cashbacks", { params: { query: params } }, { placeholderData: keepPreviousData });

  const columns: Column<Cashback>[] = [
    { key: "usta", header: "Usta", cell: (item) => <span className="font-medium">{item.usta_name}</span> },
    { key: "order", header: "Zakaz", from: 760, cell: (item) => <span className="num">{item.order_number}</span> },
    { key: "amount", header: "Summa, so'm", align: "right", from: 900, cell: (item) => <span className="num">{formatNumber(item.order_amount)}</span> },
    { key: "coins", header: "Cashback", align: "right", cell: (item) => <CoinAmount amount={item.coin_amount} /> },
    { key: "reason", header: "To'xtash sababi", from: 700, wrap: true, cell: (item) => <span className="text-muted">{reasonsOf(item)}</span> },
    { key: "date", header: "Sana", from: 960, cell: (item) => <span className="num text-muted">{formatDate(item.created_at)}</span> },
    {
      key: "actions", header: "Holat", align: "right", cell: (item) => item.status === "needs_approval" && isAdmin ? (
        <span className="inline-flex flex-wrap justify-end gap-2 py-2 align-middle sm:flex-nowrap">
          <Button size="sm" variant="danger" onClick={() => setDialog({ kind: "reject", item })}>Rad etish</Button>
          <Button size="sm" onClick={() => setDialog({ kind: "approve", item })}>Tasdiqlash</Button>
        </span>
      ) : <StatusBadge {...CASHBACK_STATUS[item.status]} />,
    },
  ];

  return (
    <>
      <PageHeader
        title="Cashback"
        subtitle={settings && `${formatNumber(settings.operator_approval_limit)} coindan katta yoki shubhali cashback admin tasdig'ini kutadi`}
        actions={<ButtonLink href="/admin/sozlamalar" variant="secondary">Foiz va bosqichlar</ButtonLink>}
      />
      <Card flush>
        <Toolbar>
          <CompactSelect label="Holat" emptyLabel="Barcha holatlar" options={optionsOf(CASHBACK_STATUS)} value={status} onChange={setStatus} />
        </Toolbar>
        <ServerTable
          caption="Cashbacklar"
          query={query}
          list={state}
          columns={columns}
          rowKey={(item) => item.id}
          onSelect={(item) => setDialog({ kind: "view", item })}
          emptyIcon={ShieldCheck}
          emptyTitle={status === "needs_approval" ? "Tasdiq kutayotgan cashback yo'q" : "Cashback yo'q"}
          emptyText={status === "needs_approval" ? "Yangi katta yoki shubhali cashback paydo bo'lsa, shu yerga tushadi." : undefined}
        />
      </Card>
      {dialog?.kind === "view" && <CashbackModal item={dialog.item} onClose={() => setDialog(null)} />}
      {dialog && dialog.kind !== "view" && <ReviewDialog {...dialog} onClose={() => setDialog(null)} />}
    </>
  );
}
