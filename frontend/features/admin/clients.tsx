"use client";

import { keepPreviousData } from "@tanstack/react-query";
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
import { useSession } from "@/lib/api/session";
import type { LeadSource, LeadStatus, OrderingOf, StaffLead } from "@/lib/api/types";
import { LEAD_SOURCE, LEAD_STATUS, optionsOf } from "@/lib/domain/labels";
import { formatDate } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { useList } from "@/lib/use-list";
import { toOptions, useCategories } from "./lists";
import { OrderFormModal } from "./order-form";
import { ReassignDialog } from "./reassign-dialog";

type Ordering = OrderingOf<"/api/v1/staff/leads">;
type Dialog = "view" | "order" | "reassign";

const NO_USTA = "Biriktirilmagan";

const COLUMNS: Column<StaffLead, Ordering>[] = [
  { key: "name", header: "Mijoz", ordering: "client_name", cell: (lead) => <span className="font-medium">{lead.client_name}</span> },
  { key: "phone", header: "Telefon", from: 590, cell: (lead) => <PhoneLink phone={lead.client_phone} /> },
  { key: "product", header: "Mahsulot", from: 450, cell: (lead) => lead.category_name ?? <span className="text-muted">Tanlanmagan</span> },
  { key: "usta", header: "Usta", from: 760, cell: (lead) => lead.usta_name ?? <span className="text-muted">{NO_USTA}</span> },
  { key: "source", header: "Manba", from: 900, cell: (lead) => <span className="text-muted">{LEAD_SOURCE[lead.source]}</span> },
  { key: "status", header: "Holat", ordering: "status", cell: (lead) => <StatusBadge {...LEAD_STATUS[lead.status]} /> },
  { key: "date", header: "Sana", align: "right", from: 700, ordering: "created_at", cell: (lead) => <span className="num text-muted">{formatDate(lead.created_at)}</span> },
];

/** Zakaz ochilguncha holatni operator belgilaydi, keyin uni zakazning o'zi o'zgartiradi */
const MANUAL = ["contacted", "lost"] as const;

function LeadActions({ lead, onOpen }: { lead: StaffLead; onOpen: (dialog: Dialog) => void }) {
  const { isAdmin } = useSession();
  const { run, pending } = useAction();
  const open = lead.status !== "ordered" && lead.status !== "completed";
  const params = { path: { lead_id: lead.id } };
  return (
    <>
      {isAdmin && <Button variant="ghost" onClick={() => onOpen("reassign")}>Ustasini almashtirish</Button>}
      {open && MANUAL.filter((status) => status !== lead.status).map((status) => (
        <Button
          key={status}
          variant={status === "lost" ? "danger" : "secondary"}
          disabled={pending}
          onClick={() => run(() => api.PATCH("/api/v1/staff/leads/{lead_id}", { params, body: { status } }), `Holat: ${LEAD_STATUS[status].text}`)}
        >
          {LEAD_STATUS[status].text}
        </Button>
      ))}
      <Button onClick={() => onOpen("order")}>Zakaz yaratish</Button>
    </>
  );
}

function LeadModal({ lead, onOpen, onClose }: { lead: StaffLead; onOpen: (dialog: Dialog) => void; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} title={lead.client_name} footer={<LeadActions lead={lead} onOpen={onOpen} />}>
      <DetailList
        items={[
          ["Holat", <StatusBadge key="status" {...LEAD_STATUS[lead.status]} />],
          ["Telefon", <PhoneLink key="phone" phone={lead.client_phone} />],
          ["Mahsulot", lead.category_name ?? "Tanlanmagan"],
          ["Usta", lead.usta_name ?? NO_USTA],
          ["Manba", LEAD_SOURCE[lead.source]],
          ["Yozdirilgan", <span key="date" className="num">{formatDate(lead.created_at)}</span>],
          ["Zakazlari", <span key="orders" className="num">{lead.orders_count}</span>],
          ["Izoh", lead.note || "Yo'q"],
        ]}
      />
    </Modal>
  );
}

export function Clients() {
  const [status, setStatus] = useState<LeadStatus | "">("");
  const [source, setSource] = useState<LeadSource | "">("");
  const [category_id, setCategory] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>("view");
  const { state, params } = useList({ filters: { status, source, category_id }, ordering: "-created_at" as Ordering });
  const query = $api.useQuery("get", "/api/v1/staff/leads", { params: { query: params } }, { placeholderData: keepPreviousData });
  const categories = useCategories();
  const opened = query.data?.items.find((lead) => lead.id === openId);
  const close = () => setOpenId(null);

  return (
    <>
      <PageHeader title="Mijozlar" subtitle="Ustalar yozdirgan va saytdan kelgan mijozlar" />
      <Card flush>
        <Toolbar>
          <SearchBar label="Mijoz, usta yoki telefon" value={state.search} onChange={state.setSearch} />
          <CompactSelect label="Holat" emptyLabel="Barcha holatlar" options={optionsOf(LEAD_STATUS)} value={status} onChange={setStatus} />
          <CompactSelect label="Mahsulot" emptyLabel="Barcha mahsulotlar" options={toOptions(categories)} value={category_id} onChange={setCategory} />
          <CompactSelect label="Manba" emptyLabel="Barcha manbalar" options={optionsOf(LEAD_SOURCE)} value={source} onChange={setSource} />
        </Toolbar>
        <ServerTable
          caption="Mijozlar"
          query={query}
          list={state}
          columns={COLUMNS}
          rowKey={(lead) => lead.id}
          onSelect={(lead) => {
            setDialog("view");
            setOpenId(lead.id);
          }}
        />
      </Card>
      {opened && dialog === "view" && <LeadModal lead={opened} onOpen={setDialog} onClose={close} />}
      {opened && dialog === "order" && <OrderFormModal lead={opened} onClose={close} />}
      {opened && dialog === "reassign" && <ReassignDialog lead={opened} onClose={close} />}
    </>
  );
}
