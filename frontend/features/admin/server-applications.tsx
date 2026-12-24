"use client";

import { type Column, DataTable } from "@/components/ui/data-table";
import { PhoneLink } from "@/components/ui/phone-link";
import { ErrorState, SkeletonLoader } from "@/components/ui/states";
import { type ServerApplication, useServerApplications } from "@/lib/api/staff";
import { formatDateTime } from "@/lib/format";

const COLUMNS: Column<ServerApplication>[] = [
  { key: "name", header: "Usta", cell: (item) => <span className="font-medium">{item.first_name} {item.last_name}</span>, sort: (item) => item.first_name },
  { key: "phone", header: "Telefon", cell: (item) => <PhoneLink phone={item.phone} /> },
  { key: "region", header: "Hudud", from: "md", cell: (item) => item.region },
  { key: "time", header: "Vaqt", align: "right", from: "sm", cell: (item) => <span className="num">{formatDateTime(item.created_at)}</span>, sort: (item) => item.created_at },
];

/** Bazadagi haqiqiy arizalar. Hozircha faqat ko'rish: tasdiqlash endpointi hali yo'q. */
export function ServerApplications() {
  const { result, retry } = useServerApplications();
  if (result.status === "error") return <ErrorState title="Arizalar yuklanmadi" text="Server javob bermadi." onRetry={retry} />;
  if (result.status !== "ready") return <div className="space-y-3 p-5" role="status" aria-label="Yuklanmoqda"><SkeletonLoader className="h-10" /><SkeletonLoader className="h-10" /><SkeletonLoader className="h-10" /></div>;
  return <DataTable caption="Serverdagi arizalar" columns={COLUMNS} rows={result.data} rowKey={(item) => item.id} emptyTitle="Bazada ariza yo'q" emptyText="Ariza qabul qiluvchi endpoint tayyor bo'lgach, shu yerda ko'rinadi." />;
}
