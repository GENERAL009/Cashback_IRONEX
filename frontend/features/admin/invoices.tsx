"use client";

import { FileText, Maximize2 } from "lucide-react";
import { useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { FilterSelect } from "@/components/ui/filter-select";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { PhoneLink } from "@/components/ui/phone-link";
import { SearchBar } from "@/components/ui/search-bar";
import { EmptyState } from "@/components/ui/states";
import { StatusBadge } from "@/components/ui/status-badge";
import { Tabs } from "@/components/ui/tabs";
import { Toolbar } from "@/components/ui/toolbar";
import { useSession } from "@/lib/api/session";
import { DEMO_NOW } from "@/lib/demo/data";
import { useDemo } from "@/lib/demo/store";
import { APPLICATION_STATUS, REGIONS, VERIFICATION } from "@/lib/domain/labels";
import type { Application } from "@/lib/domain/types";
import { formatRecent } from "@/lib/format";
import { matches, toOptions } from "@/lib/search";
import { ApplicationDetails } from "./application-details";
import { type Review, ReviewDialog } from "./review-dialog";
import { ServerApplications } from "./server-applications";

const COLUMNS: Column<Application>[] = [
  { key: "name", header: "Usta", cell: (item) => <span className="font-medium">{item.firstName} {item.lastName}</span>, sort: (item) => item.firstName },
  { key: "phone", header: "Telefon", from: "md", cell: (item) => <PhoneLink phone={item.phone} /> },
  { key: "region", header: "Hudud", from: "lg", cell: (item) => item.region, sort: (item) => item.region },
  { key: "verification", header: "Tasdiqlash", cell: (item) => <StatusBadge tone={VERIFICATION[item.verification].tone}>{VERIFICATION[item.verification].text}</StatusBadge>, sort: (item) => item.verification },
  { key: "time", header: "Vaqt", align: "right", from: "sm", cell: (item) => <span className="num">{formatRecent(item.createdAt, DEMO_NOW)}</span>, sort: (item) => item.createdAt },
];

const isWide = () => window.matchMedia("(min-width: 80rem)").matches;

function ReviewButtons({ application, onReview }: { application: Application; onReview: (review: Review) => void }) {
  if (application.status !== "new") return null;
  return (
    <div className="grid w-full grid-cols-2 gap-3">
      <Button variant="danger" onClick={() => onReview({ application, status: "rejected" })}>Rad etish</Button>
      <Button onClick={() => onReview({ application, status: "approved" })}>Tasdiqlash</Button>
    </div>
  );
}

function DemoInvoices() {
  const applications = useDemo((state) => state.applications);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("new");
  const [verification, setVerification] = useState("");
  const [region, setRegion] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [review, setReview] = useState<Review | null>(null);

  const visible = applications.filter((item) =>
    (!status || item.status === status) &&
    (!verification || item.verification === verification) &&
    (!region || item.region === region) &&
    matches(query, [`${item.firstName} ${item.lastName}`], item.phone));
  const selected = visible.find((item) => item.id === selectedId) ?? visible[0];

  return (
    <>
      <div className="grid items-start gap-4 lg:gap-6 xl:grid-cols-[1fr_20rem]">
        <Card flush>
          <Toolbar>
            <SearchBar label="Ism yoki telefon" value={query} onChange={setQuery} />
            <FilterSelect label="Holat" allLabel="Barcha holatlar" options={toOptions(APPLICATION_STATUS)} value={status} onChange={setStatus} />
            <FilterSelect label="Tasdiqlash usuli" allLabel="Barcha usullar" options={toOptions(VERIFICATION)} value={verification} onChange={setVerification} />
            <FilterSelect label="Hudud" allLabel="Barcha hududlar" options={REGIONS.map((value) => ({ value, label: value }))} value={region} onChange={setRegion} />
          </Toolbar>
          <DataTable
            caption="Usta arizalari"
            columns={COLUMNS}
            rows={visible}
            rowKey={(item) => item.id}
            selected={selected?.id}
            emptyTitle="Ariza yo'q"
            onSelect={(item) => {
              setSelectedId(item.id);
              if (!isWide()) setDetailsOpen(true);
            }}
          />
        </Card>
        <aside className="hidden xl:sticky xl:top-6 xl:block" aria-label="Ariza ma'lumoti">
          {selected ? (
            <Card title="Ariza ma'lumoti" className="border-t-2 border-t-gold" action={<IconButton label="Katta oynada ochish" className="-mr-3" onClick={() => setDetailsOpen(true)}><Maximize2 className="size-4.5" /></IconButton>}>
              <h3 className="mb-3 text-h3 font-bold">{selected.firstName} {selected.lastName}</h3>
              <ApplicationDetails application={selected} />
              <div className="mt-4"><ReviewButtons application={selected} onReview={setReview} /></div>
            </Card>
          ) : <Card><EmptyState icon={FileText} title="Ariza tanlanmagan" /></Card>}
        </aside>
      </div>
      <Modal
        open={detailsOpen && selected !== undefined && review === null}
        onClose={() => setDetailsOpen(false)}
        title={selected ? `${selected.firstName} ${selected.lastName}` : ""}
        footer={selected?.status === "new" && <ReviewButtons application={selected} onReview={setReview} />}
      >
        {selected && <ApplicationDetails application={selected} />}
      </Modal>
      {review && (
        <ReviewDialog
          review={review}
          onClose={() => {
            setReview(null);
            setDetailsOpen(false);
          }}
        />
      )}
    </>
  );
}

export function Invoices() {
  const { user } = useSession();
  const waiting = useDemo((state) => state.applications).filter((item) => item.status === "new").length;
  const [source, setSource] = useState<"demo" | "server">("demo");

  return (
    <>
      <PageHeader title="Invoice" subtitle={`${waiting} ta yangi ariza`} />
      {user ? (
        <Tabs label="Ma'lumot manbasi" value={source} onChange={setSource} tabs={[{ key: "demo", label: "Namuna" }, { key: "server", label: "Server" }]}>
          {source === "demo" ? <DemoInvoices /> : <Card flush><ServerApplications /></Card>}
        </Tabs>
      ) : <DemoInvoices />}
    </>
  );
}
