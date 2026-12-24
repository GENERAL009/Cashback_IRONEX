"use client";

import { ChartNoAxesColumn, ClipboardList, Coins, Wrench } from "lucide-react";
import { useState } from "react";
import { LevelBadge } from "@/components/brand/level";
import { Card } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { FilterSelect } from "@/components/ui/filter-select";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { SearchBar } from "@/components/ui/search-bar";
import { StatCard } from "@/components/ui/stat-card";
import { Toolbar } from "@/components/ui/toolbar";
import { MONTH_OPTIONS } from "@/features/leaderboard/leaderboard";
import { Podium } from "@/features/leaderboard/podium";
import { RankChange } from "@/features/leaderboard/rank-change";
import { type RankedUsta, rankUstas } from "@/features/leaderboard/ranking";
import { CURRENT_MONTH, type RankingMonth } from "@/lib/demo/data/ustas";
import { useDemo } from "@/lib/demo/store";
import { SOM_PER_BALL } from "@/lib/domain/rules";
import { formatCompact, formatNumber } from "@/lib/format";
import { matches } from "@/lib/search";
import { LevelDistribution } from "./level-distribution";
import { UstaDetails } from "./usta-details";

export function RankingAdmin() {
  const ustas = useDemo((state) => state.ustas);
  const levels = useDemo((state) => state.levels);
  const [month, setMonth] = useState<RankingMonth>(CURRENT_MONTH);
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const ranking = rankUstas(ustas, month);
  const current = month === CURRENT_MONTH;
  const total = ranking.reduce((sum, { ball }) => sum + ball, 0);
  const orders = ranking.reduce((sum, item) => sum + item.orders, 0);
  const visible = ranking.filter(({ usta }) => (!level || usta.level === level) && matches(query, [usta.name, usta.region]));
  const opened = ustas.find((usta) => usta.id === openId);

  const columns: Column<RankedUsta>[] = [
    { key: "rank", header: "O'rin", sort: ({ rank }) => rank, cell: ({ rank }) => <span className={rank <= 3 ? "num font-bold text-gold-light" : "num text-muted"}>{rank}</span> },
    { key: "name", header: "Usta", sort: ({ usta }) => usta.name, cell: ({ usta }) => <><span className="block font-medium">{usta.name}</span><span className="block text-small text-muted">{usta.region}</span></> },
    { key: "level", header: "Daraja", from: "sm", cell: ({ usta }) => <LevelBadge level={usta.level} /> },
    { key: "orders", header: "Zakaz", align: "right", from: "md", sort: (item) => item.orders, cell: (item) => <span className="num">{item.orders}</span> },
    { key: "sales", header: "Savdo, so'm", align: "right", from: "md", sort: ({ ball }) => ball, cell: ({ ball }) => <span className="num">{formatNumber(ball * SOM_PER_BALL)}</span> },
    { key: "ball", header: "Ball", align: "right", sort: ({ ball }) => ball, cell: ({ ball }) => <span className="num font-bold">{formatNumber(ball)}</span> },
    ...(current ? [{ key: "change", header: "O'zgarish", align: "right", from: "sm", cell: ({ change }) => <RankChange change={change} /> } satisfies Column<RankedUsta>] : []),
  ];

  return (
    <>
      <PageHeader
        title="Reyting"
        subtitle="Ball bajarilgan zakazdan hisoblanadi, uni qo'lda o'zgartirib bo'lmaydi"
        actions={<FilterSelect label="Oy" options={MONTH_OPTIONS} value={month} onChange={(value) => setMonth(value as RankingMonth)} />}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:gap-6 xl:grid-cols-4">
        <StatCard icon={Coins} label="Jami ball" value={formatNumber(total)} />
        <StatCard icon={ClipboardList} label="Zakazlar" value={formatNumber(orders)} />
        <StatCard icon={ChartNoAxesColumn} label="Savdo, so'm" value={formatCompact(total * SOM_PER_BALL)} />
        <StatCard icon={Wrench} label="Qatnashgan ustalar" value={String(ranking.length)} />
      </div>
      <div className="mt-4 grid items-start gap-4 lg:mt-6 lg:gap-6 xl:grid-cols-[1fr_22rem]">
        <Card flush>
          <Toolbar>
            <SearchBar label="Usta yoki viloyat" value={query} onChange={setQuery} />
            <FilterSelect label="Daraja" allLabel="Barcha darajalar" options={levels.map(({ key, name }) => ({ value: key, label: name }))} value={level} onChange={setLevel} />
          </Toolbar>
          <DataTable key={month} caption="Oylik reyting" columns={columns} rows={visible} rowKey={({ usta }) => usta.id} onSelect={({ usta }) => setOpenId(usta.id)} />
        </Card>
        <div className="space-y-4 lg:space-y-6">
          <Card title="Eng yaxshi uchlik" bodyClassName="pb-0 sm:pb-0"><Podium top={ranking.slice(0, 3)} /></Card>
          <LevelDistribution ustas={ranking.map(({ usta }) => usta)} levels={levels} />
        </div>
      </div>
      <Modal open={opened !== undefined} onClose={() => setOpenId(null)} title={opened?.name ?? ""} size="lg">
        {opened && <UstaDetails usta={opened} levels={levels} />}
      </Modal>
    </>
  );
}
