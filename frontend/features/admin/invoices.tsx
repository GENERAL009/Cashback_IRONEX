"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { FileText, Maximize2, PhoneOff, Undo2 } from "lucide-react";
import { useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CompactSelect } from "@/components/ui/compact-select";
import { type Column, ServerTable } from "@/components/ui/data-table";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { PhoneLink } from "@/components/ui/phone-link";
import { QueryView } from "@/components/ui/query-view";
import { SearchBar } from "@/components/ui/search-bar";
import { EmptyState, ListSkeleton } from "@/components/ui/states";
import { StatusBadge } from "@/components/ui/status-badge";
import { Toolbar } from "@/components/ui/toolbar";
import { api } from "@/lib/api/client";
import { $api } from "@/lib/api/query";
import { useSession } from "@/lib/api/session";
import type { Application, ApplicationDetail, ApplicationStatus, OrderingOf } from "@/lib/api/types";
import { APPLICATION_STATUS, optionsOf, PHONE_CHECK, phoneCheckOf } from "@/lib/domain/labels";
import { isOpenApplication } from "@/lib/domain/rules";
import { formatRecent } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { useList } from "@/lib/use-list";
import { ApplicationDetails } from "./application-details";
import { claimApplication, type Review, ReviewDialog } from "./review-dialog";

type Ordering = OrderingOf<"/api/v1/staff/applications">;

const COLUMNS: Column<Application, Ordering>[] = [
  { key: "name", header: "Usta", ordering: "first_name", cell: (item) => <span className="font-medium">{item.first_name} {item.last_name}</span> },
  { key: "phone", header: "Telefon", from: 590, cell: (item) => <PhoneLink phone={item.phone} /> },
  { key: "experience", header: "Tajriba", from: 760, cell: (item) => <span className="num">{item.experience_years} yil</span> },
  { key: "team", header: "Brigada", from: 760, cell: (item) => (item.team_size === null ? "—" : <span className="num">{item.team_size} kishi</span>) },
  { key: "warranty", header: "Kafolat", from: 760, cell: (item) => <span className="block max-w-28 truncate">{item.warranty || "—"}</span> },
  { key: "check", header: "Tasdiqlash", cell: (item) => <StatusBadge {...phoneCheckOf(item)} /> },
  { key: "time", header: "Vaqt", align: "right", from: 700, ordering: "created_at", cell: (item) => <span className="num">{formatRecent(item.created_at)}</span> },
];

const isWide = () => window.matchMedia("(min-width: 80rem)").matches;

function Actions({ application, onReview, onDone }: {
  application: ApplicationDetail; onReview: (review: Review) => void; onDone: () => void;
}) {
  const { user, isAdmin } = useSession();
  const { run, pending } = useAction();
  const path = { application_id: application.id };
  const reviewing = application.status === "in_review";
  const registered = application.existing_usta_id !== null;
  const mine = !reviewing || isAdmin || application.assigned_to_id === user?.id;
  if (!mine) return <p className="text-small text-muted">Bu arizani hozir {application.assigned_to_name} ko'ryapti.</p>;

  async function noAnswer() {
    const saved = await run(async () => {
      await claimApplication(application);
      await api.POST("/api/v1/staff/applications/{application_id}/no-answer", { params: { path } });
    }, "Belgilandi, ariza ro'yxatda qoldi");
    if (saved) onDone();
  }

  return (
    <div className="grid w-full grid-cols-2 gap-3">
      <Button variant="danger" className={registered ? "col-span-2" : undefined} onClick={() => onReview({ application, decision: "reject" })}>Rad etish</Button>
      {!registered && <Button onClick={() => onReview({ application, decision: "approve" })}>Tasdiqlash</Button>}
      <Button variant="ghost" className={reviewing ? undefined : "col-span-2"} disabled={pending} onClick={noAnswer}><PhoneOff className="size-4" aria-hidden />Javob bermadi</Button>
      {reviewing && (
        <Button variant="ghost" disabled={pending} onClick={() => run(() => api.POST("/api/v1/staff/applications/{application_id}/release", { params: { path } }), "Ariza ro'yxatga qaytarildi")}>
          <Undo2 className="size-4" aria-hidden />Qaytarish
        </Button>
      )}
    </div>
  );
}

export function Invoices() {
  const [status, setStatus] = useState<ApplicationStatus | "">("new");
  const [checked, setChecked] = useState<keyof typeof PHONE_CHECK | "">("");
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [review, setReview] = useState<Review | null>(null);

  const { state, params } = useList({ filters: { status, checked }, ordering: "-created_at" as Ordering });
  const { checked: chosenCheck, ...query } = params;
  const list = $api.useQuery("get", "/api/v1/staff/applications", { params: { query: { ...query, phone_confirmed: chosenCheck && chosenCheck === "true" } } }, { placeholderData: keepPreviousData });
  // Tanlanmagan bo'lsa, ro'yxatdagi birinchisi ochiq turadi
  const selectedId = chosenId ?? list.data?.items[0]?.id;
  const details = $api.useQuery("get", "/api/v1/staff/applications/{application_id}", { params: { path: { application_id: selectedId ?? "" } } }, { enabled: selectedId !== undefined });
  const selected = selectedId === undefined ? undefined : details.data;

  function finish() {
    setChosenId(null);
    setDetailsOpen(false);
  }

  const actions = selected && isOpenApplication(selected) && <Actions application={selected} onReview={setReview} onDone={finish} />;
  return (
    <>
      <PageHeader title="Invoice" subtitle="Usta bo'lish uchun kelgan arizalar" />
      <div className="grid items-start gap-4 lg:gap-6 xl:grid-cols-[1fr_20rem]">
        <Card flush>
          <Toolbar>
            <SearchBar label="Ism yoki telefon" value={state.search} onChange={state.setSearch} />
            <CompactSelect label="Holat" emptyLabel="Barcha holatlar" options={optionsOf(APPLICATION_STATUS)} value={status} onChange={setStatus} />
            <CompactSelect label="Telefon tekshiruvi" emptyLabel="Barcha raqamlar" options={optionsOf(PHONE_CHECK)} value={checked} onChange={setChecked} />
          </Toolbar>
          <ServerTable
            caption="Usta arizalari"
            query={list}
            list={state}
            columns={COLUMNS}
            rowKey={(item) => item.id}
            selected={selectedId}
            emptyTitle="Ariza yo'q"
            onSelect={(item) => {
              setChosenId(item.id);
              if (!isWide()) setDetailsOpen(true);
            }}
          />
        </Card>
        <aside className="hidden xl:sticky xl:top-6 xl:block" aria-label="Ariza ma'lumoti">
          {selectedId === undefined ? <Card><EmptyState icon={FileText} title="Ariza tanlanmagan" /></Card> : (
            <Card title="Ariza ma'lumoti" className="border-t-2 border-t-gold" action={<IconButton label="Katta oynada ochish" className="-mr-3" onClick={() => setDetailsOpen(true)}><Maximize2 className="size-4.5" /></IconButton>}>
              <QueryView query={details} skeleton={<ListSkeleton />}>
                {(application) => (
                  <>
                    <ApplicationDetails application={application} />
                    <div className="mt-4">{actions}</div>
                  </>
                )}
              </QueryView>
            </Card>
          )}
        </aside>
      </div>
      <Modal
        open={detailsOpen && selected !== undefined && review === null}
        onClose={() => setDetailsOpen(false)}
        title={selected ? `${selected.first_name} ${selected.last_name}` : ""}
        footer={actions}
      >
        {selected && <ApplicationDetails application={selected} />}
      </Modal>
      {review && <ReviewDialog review={review} onClose={() => setReview(null)} onDone={finish} />}
    </>
  );
}
