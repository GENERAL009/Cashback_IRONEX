"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { Inbox } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, DetailList } from "@/components/ui/card";
import { CompactSelect } from "@/components/ui/compact-select";
import { type Column, ServerTable } from "@/components/ui/data-table";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { PhoneLink } from "@/components/ui/phone-link";
import { SearchBar } from "@/components/ui/search-bar";
import { StatusBadge } from "@/components/ui/status-badge";
import { Toolbar } from "@/components/ui/toolbar";
import { EDITOR_OPEN } from "@/features/configurator/availability";
import { readDesign } from "@/features/configurator/design";
import { $api } from "@/lib/api/query";
import type { Lead, LeadStatus, OrderingOf } from "@/lib/api/types";
import { LEAD_STATUS, optionsOf } from "@/lib/domain/labels";
import { formatDate, formatDateTime } from "@/lib/format";
import { useList } from "@/lib/use-list";
import { LeadActions } from "./lead-actions";
import { linesOf } from "./lead-note";
import { OrderFormModal } from "./order-form";

type Ordering = OrderingOf<"/api/v1/staff/leads">;

const COLUMNS: Column<Lead, Ordering>[] = [
  { key: "name", header: "Mijoz", ordering: "client_name", cell: (lead) => <span className="font-medium">{lead.client_name}</span> },
  { key: "phone", header: "Telefon", from: 590, cell: (lead) => <PhoneLink phone={lead.client_phone} /> },
  { key: "request", header: "So'rov", from: 760, wrap: true, cell: (lead) => <span className="text-muted">{linesOf(lead)[0]}</span> },
  { key: "status", header: "Holat", ordering: "status", cell: (lead) => <StatusBadge {...LEAD_STATUS[lead.status]} /> },
  { key: "date", header: "Sana", align: "right", from: 450, ordering: "created_at", cell: (lead) => <span className="num text-muted">{formatDate(lead.created_at)}</span> },
];

const CHECK_EVERY_MS = 60_000;

const editorOf = ({ id }: Lead) => `/admin/zakazlar/3d?sorov=${id}`;

/** So'rov matni: 3D tahrirlagich yopiq bo'lsa yoki eski so'rovdan uyni tiklab bo'lmasa */
function RequestModal({ lead, onOrder, onClose }: { lead: Lead; onOrder: () => void; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} title={lead.client_name} footer={<><LeadActions lead={lead} /><Button variant="secondary" onClick={onOrder}>Oddiy zakaz</Button><ButtonLink href={editorOf(lead)}>3D zakaz</ButtonLink></>}>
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

/** Saytdagi 3D konfiguratordan "Hisoblash uchun ariza yuborish" bilan kelgan so'rovlar. Bosilsa, mijozning uyi 3D da ochiladi. */
export function Requests() {
  const router = useRouter();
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
          onSelect={(lead) => (EDITOR_OPEN && readDesign(lead.context) ? router.push(editorOf(lead)) : setOpenId(lead.id))}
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
