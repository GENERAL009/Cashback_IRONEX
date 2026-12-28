"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { Inbox } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, DetailList } from "@/components/ui/card";
import { CompactSelect } from "@/components/ui/compact-select";
import { type Column, ServerTable } from "@/components/ui/data-table";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { PhoneLink } from "@/components/ui/phone-link";
import { SearchBar } from "@/components/ui/search-bar";
import { StatusBadge } from "@/components/ui/status-badge";
import { Toolbar } from "@/components/ui/toolbar";
import { api } from "@/lib/api/client";
import { $api } from "@/lib/api/query";
import type { Lead, LeadStatus, OrderingOf } from "@/lib/api/types";
import { LEAD_STATUS, optionsOf } from "@/lib/domain/labels";
import { formatDate, formatDateTime } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { useList } from "@/lib/use-list";
import { OrderFormModal } from "./order-form";

type Ordering = OrderingOf<"/api/v1/staff/leads">;

/** Konfigurator izohida har qator bitta narsa: uy, mahsulotlar soni, listlar. Eski so'rovlarda gaplar va mahsulot nomi bor. */
function linesOf({ note, category_name }: Lead) {
  const lines = [category_name, ...(note.includes("\n") ? note.split("\n") : note.replace(/\.$/, "").split(/\.\s+(?=[A-Z])/))].filter(Boolean);
  return lines.length ? lines : ["Izoh yo'q"];
}

const COLUMNS: Column<Lead, Ordering>[] = [
  { key: "name", header: "Mijoz", ordering: "client_name", cell: (lead) => <span className="font-medium">{lead.client_name}</span> },
  { key: "phone", header: "Telefon", from: 590, cell: (lead) => <PhoneLink phone={lead.client_phone} /> },
  { key: "request", header: "So'rov", from: 760, wrap: true, cell: (lead) => <span className="text-muted">{linesOf(lead)[0]}</span> },
  { key: "status", header: "Holat", ordering: "status", cell: (lead) => <StatusBadge {...LEAD_STATUS[lead.status]} /> },
  { key: "date", header: "Sana", align: "right", from: 450, ordering: "created_at", cell: (lead) => <span className="num text-muted">{formatDate(lead.created_at)}</span> },
];

const CHECK_EVERY_MS = 60_000;

/** Zakaz ochilguncha holatni operator belgilaydi, keyin uni zakazning o'zi o'zgartiradi */
const MANUAL = ["contacted", "lost"] as const;

function RequestActions({ lead, onOrder }: { lead: Lead; onOrder: () => void }) {
  const { run, pending } = useAction();
  const open = lead.status !== "ordered" && lead.status !== "completed";
  const params = { path: { lead_id: lead.id } };
  return (
    <>
      {open && MANUAL.filter((status) => status !== lead.status).toReversed().map((status) => (
        <Button
          key={status}
          variant={status === "lost" ? "danger" : "secondary"}
          disabled={pending}
          onClick={() => run(() => api.PATCH("/api/v1/staff/leads/{lead_id}", { params, body: { status } }), `Holat: ${LEAD_STATUS[status].text}`)}
        >
          {LEAD_STATUS[status].text}
        </Button>
      ))}
      <Button onClick={onOrder}>Zakaz yaratish</Button>
    </>
  );
}

function RequestModal({ lead, onOrder, onClose }: { lead: Lead; onOrder: () => void; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} title={lead.client_name} footer={<RequestActions lead={lead} onOrder={onOrder} />}>
      <DetailList
        items={[
          ["Holat", <StatusBadge key="status" {...LEAD_STATUS[lead.status]} />],
          ["Telefon", <PhoneLink key="phone" phone={lead.client_phone} />],
          ["Yuborilgan", <span key="date" className="num">{formatDateTime(lead.created_at)}</span>],
          ["Zakazi", <span key="order" className="num">{lead.order?.number ?? "Yo'q"}</span>],
        ]}
      />
      <h3 className="mb-1.5 mt-5 font-semibold">Nima so'ragan</h3>
      <ul className="space-y-1.5 text-muted">{linesOf(lead).map((line) => <li key={line}>{line}</li>)}</ul>
    </Modal>
  );
}

/** Saytdagi 3D konfiguratordan "Hisoblash uchun ariza yuborish" bilan kelgan so'rovlar */
export function Requests() {
  const [status, setStatus] = useState<LeadStatus | "">("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [ordering, setOrdering] = useState(false);
  const { state, params } = useList({ filters: { status }, ordering: "-created_at" as Ordering });
  const query = $api.useQuery("get", "/api/v1/staff/leads", { params: { query: params } }, { placeholderData: keepPreviousData, refetchInterval: CHECK_EVERY_MS });
  const opened = query.data?.items.find((lead) => lead.id === openId);

  function close() {
    setOpenId(null);
    setOrdering(false);
  }

  return (
    <>
      <PageHeader title="So'rovlar" subtitle="3D konfiguratordan hisoblash uchun kelgan arizalar" />
      <Card flush>
        <Toolbar>
          <SearchBar label="Ism yoki telefon" value={state.search} onChange={state.setSearch} />
          <CompactSelect label="Holat" emptyLabel="Barcha holatlar" options={optionsOf(LEAD_STATUS)} value={status} onChange={setStatus} />
        </Toolbar>
        <ServerTable
          caption="So'rovlar"
          query={query}
          list={state}
          columns={COLUMNS}
          rowKey={(lead) => lead.id}
          onSelect={(lead) => setOpenId(lead.id)}
          emptyIcon={Inbox}
          emptyTitle="So'rov yo'q"
          emptyText="Konfiguratorda kimdir ariza yuborsa, shu yerda ko'rinadi."
        />
      </Card>
      {opened && (ordering
        ? <OrderFormModal lead={opened} onClose={close} />
        : <RequestModal lead={opened} onOrder={() => setOrdering(true)} onClose={close} />)}
    </>
  );
}
