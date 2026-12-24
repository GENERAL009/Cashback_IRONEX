"use client";

import { type Column, DataTable } from "@/components/ui/data-table";
import { ErrorState, SkeletonLoader } from "@/components/ui/states";
import { type ServerLevel, useServerLevels } from "@/lib/api/staff";
import { formatNumber, formatRate } from "@/lib/format";

const COLUMNS: Column<ServerLevel>[] = [
  { key: "name", header: "Daraja", cell: (level) => <span className="font-semibold">{level.name}</span> },
  { key: "ball", header: "Kerakli ball", align: "right", cell: (level) => <span className="num">{formatNumber(level.min_ball)}</span> },
  { key: "rate", header: "Asosiy foiz", align: "right", cell: (level) => <span className="num">{level.rate_bps === null ? "Belgilanmagan" : formatRate(level.rate_bps)}</span> },
];

/** Bazadagi haqiqiy bosqichlar. Hozircha faqat ko'rish: saqlash endpointi hali yo'q. */
export function ServerLevels() {
  const { result, retry } = useServerLevels();
  if (result.status === "error") return <ErrorState title="Bosqichlar yuklanmadi" text="Server javob bermadi." onRetry={retry} />;
  if (result.status !== "ready") return <div className="space-y-3 p-5" role="status" aria-label="Yuklanmoqda"><SkeletonLoader className="h-10" /><SkeletonLoader className="h-10" /><SkeletonLoader className="h-10" /></div>;
  return <DataTable caption="Serverdagi bosqichlar" columns={COLUMNS} rows={result.data} rowKey={(level) => level.name} footer={false} />;
}
