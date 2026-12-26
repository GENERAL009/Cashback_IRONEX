"use client";

import { ChartNoAxesColumn, ClipboardList, Coins, Wrench } from "lucide-react";
import { useState } from "react";
import { LevelBadge } from "@/components/brand/level";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CompactSelect } from "@/components/ui/compact-select";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { type Column, DataTable } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/page-header";
import { QueryView } from "@/components/ui/query-view";
import { SearchBar } from "@/components/ui/search-bar";
import { StatCard } from "@/components/ui/stat-card";
import { EmptyState } from "@/components/ui/states";
import { Toolbar } from "@/components/ui/toolbar";
import { Podium } from "@/features/leaderboard/podium";
import { RankChange } from "@/features/leaderboard/rank-change";
import { api } from "@/lib/api/client";
import { $api } from "@/lib/api/query";
import { useSession } from "@/lib/api/session";
import type { StaffLeaderboard, StaffRankRow } from "@/lib/api/types";
import { formatCompact, formatNumber, shortName } from "@/lib/format";
import { monthName, recentPeriods } from "@/lib/period";
import { matches } from "@/lib/search";
import { LevelDistribution } from "./level-distribution";
import { useLevels } from "./lists";
import { UstaDetailsModal } from "./usta-details";

const ALL = 500;

const COLUMNS: Column<StaffRankRow>[] = [
  { key: "rank", header: "O'rin", sort: (row) => row.rank, cell: (row) => <span className={row.rank <= 3 ? "num font-bold text-gold-light" : "num text-muted"}>{row.rank}</span> },
  { key: "name", header: "Usta", sort: (row) => row.name, cell: (row) => <><span className="block font-medium">{row.name}</span><span className="block text-small text-muted">{row.region}</span></> },
  { key: "level", header: "Daraja", from: 590, cell: (row) => <LevelBadge name={row.level} color={row.level_color} /> },
  { key: "orders", header: "Zakaz", align: "right", from: 700, sort: (row) => row.orders_count, cell: (row) => <span className="num">{row.orders_count}</span> },
  { key: "sales", header: "Savdo, so'm", align: "right", from: 590, sort: (row) => row.sales_amount, cell: (row) => <span className="num">{formatNumber(row.sales_amount)}</span> },
  { key: "ball", header: "Ball", align: "right", sort: (row) => row.ball, cell: (row) => <span className="num font-bold">{formatNumber(row.ball)}</span> },
];
const CHANGE: Column<StaffRankRow> = { key: "change", header: "O'zgarish", align: "right", from: 450, cell: (row) => <RankChange rank={row.rank} previous={row.previous_rank} /> };

function Totals({ items }: { items: StaffRankRow[] }) {
  const sum = (value: (row: StaffRankRow) => number) => items.reduce((total, row) => total + value(row), 0);
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:gap-6 xl:grid-cols-4">
      <StatCard icon={Coins} label="Jami ball" value={formatNumber(sum((row) => row.ball))} />
      <StatCard icon={ClipboardList} label="Zakazlar" value={formatNumber(sum((row) => row.orders_count))} />
      <StatCard icon={ChartNoAxesColumn} label="Savdo, so'm" value={formatCompact(sum((row) => row.sales_amount))} />
      <StatCard icon={Wrench} label="Qatnashgan ustalar" value={formatNumber(items.length)} />
    </div>
  );
}

/** Mukofot faqat yopilgan oy uchun, bir marta va admin tasdig'i bilan beriladi */
function Award({ board: { period, is_closed, is_awarded, prizes, items } }: { board: StaffLeaderboard }) {
  const { isAdmin } = useSession();
  const [open, setOpen] = useState(false);
  if (prizes.length === 0) return <p className="p-4 text-small text-muted">Uchlik mukofoti Sozlamalar, Umumiy bo'limida belgilanadi.</p>;
  if (is_awarded) return <p className="p-4 text-small text-success">Bu oy mukofotlari berilgan.</p>;
  if (!is_closed || !isAdmin) return <p className="p-4 text-small text-muted">Mukofot oy yopilgach, admin tasdig'i bilan beriladi.</p>;
  return (
    <div className="p-4">
      <Button block onClick={() => setOpen(true)}>Mukofotlarni berish</Button>
      <ConfirmationDialog
        open={open}
        onClose={() => setOpen(false)}
        title={`${monthName(period)} mukofotlari berilsinmi?`}
        description="Coin g'oliblar hamyoniga darhol tushadi. Bir oy uchun faqat bir marta beriladi."
        confirmLabel="Berish"
        success="Mukofotlar berildi"
        onConfirm={() => api.POST("/api/v1/staff/leaderboard/{period}/award", { params: { path: { period } } })}
      >
        <ol className="space-y-1.5">
          {items.slice(0, prizes.length).map((row) => (
            <li key={row.usta_id} className="flex justify-between gap-4"><span>{row.rank}. <span className="text-ink">{row.name}</span></span><strong className="num text-gold-light">{formatNumber(prizes[row.rank - 1])}</strong></li>
          ))}
        </ol>
      </ConfirmationDialog>
    </div>
  );
}

function Board({ board, current }: { board: StaffLeaderboard; current: boolean }) {
  const { data: levels = [] } = useLevels();
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState("");
  const [opened, setOpened] = useState<StaffRankRow | null>(null);
  const { items, prizes } = board;
  const visible = items.filter((row) => (!level || row.level === level) && matches(search, [row.name, row.region]));

  return (
    <>
      <Totals items={items} />
      <div className="mt-4 grid items-start gap-4 lg:mt-6 lg:gap-6 xl:grid-cols-[1fr_22rem]">
        <Card flush>
          <Toolbar>
            <SearchBar label="Usta yoki viloyat" value={search} onChange={setSearch} />
            <CompactSelect label="Daraja" emptyLabel="Barcha darajalar" options={levels.map(({ name }) => ({ value: name, label: name }))} value={level} onChange={setLevel} />
          </Toolbar>
          <DataTable caption="Oylik reyting" columns={current ? [...COLUMNS, CHANGE] : COLUMNS} rows={visible} rowKey={(row) => row.usta_id} onSelect={setOpened} />
        </Card>
        <div className="space-y-4 lg:space-y-6">
          <Card title="Eng yaxshi uchlik" flush>
            {items.length > 0 && <div className="px-4 pt-5"><Podium top={items.slice(0, 3).map((row) => ({ ...row, name: shortName(row.name) }))} prizes={prizes} /></div>}
            <Award board={board} />
          </Card>
          <LevelDistribution levels={levels} />
        </div>
      </div>
      {opened && <UstaDetailsModal usta={{ id: opened.usta_id, name: opened.name }} onClose={() => setOpened(null)} />}
    </>
  );
}

export function RankingAdmin() {
  const [months] = useState(() => recentPeriods());
  const [period, setPeriod] = useState(months[0].value);
  const query = $api.useQuery("get", "/api/v1/staff/leaderboard", { params: { query: { period, limit: ALL } } });

  return (
    <>
      <PageHeader
        title="Reyting"
        subtitle="Ball bajarilgan zakazdan hisoblanadi, uni qo'lda o'zgartirib bo'lmaydi"
        actions={<CompactSelect label="Oy" options={months} value={period} onChange={setPeriod} />}
      />
      <QueryView query={query}>
        {(board) => board.items.length === 0
          ? <Card><EmptyState icon={ChartNoAxesColumn} title="Bu oyda ball yig'ilmagan" /></Card>
          : <Board key={period} board={board} current={period === months[0].value} />}
      </QueryView>
    </>
  );
}
