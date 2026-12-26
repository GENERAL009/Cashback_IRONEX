"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { Trophy } from "lucide-react";
import { useState } from "react";
import { LevelBadge } from "@/components/brand/level";
import { UstaHeader } from "@/components/layout/usta-header";
import { CompactSelect } from "@/components/ui/compact-select";
import { Pagination } from "@/components/ui/pagination";
import { QueryView } from "@/components/ui/query-view";
import { SearchBar } from "@/components/ui/search-bar";
import { EmptyState, SkeletonLoader } from "@/components/ui/states";
import { $api } from "@/lib/api/query";
import type { RankRow } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { daysLeftInMonth, monthName, recentPeriods } from "@/lib/period";
import { useList } from "@/lib/use-list";
import { Podium } from "./podium";
import { RankChange } from "./rank-change";

const PODIUM = 3;
const PAGE_SIZE = 10;

function RankItem({ row, current }: { row: RankRow; current: boolean }) {
  const change = current && <RankChange rank={row.rank} previous={row.previous_rank} />;
  return (
    <li
      aria-current={row.is_me || undefined}
      className={cn(
        "grid min-h-15 grid-cols-[1.75rem_1fr_auto] items-center gap-x-3 px-4 py-2 sm:grid-cols-[2rem_1.3fr_1fr_7rem_3.5rem_5rem] sm:px-5",
        row.is_me && "bg-linear-to-r from-gold/28 to-gold/8 shadow-[inset_3px_0_0_var(--color-gold)]",
      )}
    >
      <span className={cn("num font-bold", row.is_me ? "text-gold-light" : "text-muted")}>{row.rank}.</span>
      <span className="min-w-0">
        <span className={cn("block truncate font-semibold", row.is_me && "text-gold-light")}>{row.is_me ? "Siz" : row.name}</span>
        <span className="flex flex-wrap items-center gap-x-2.5 text-small text-muted sm:hidden">
          <LevelBadge name={row.level} color={row.level_color} />
          <span className="truncate">{row.region}</span>
        </span>
      </span>
      <span className="hidden truncate text-muted sm:block">{row.region}</span>
      <span className="hidden sm:block"><LevelBadge name={row.level} color={row.level_color} /></span>
      <span className="hidden sm:block">{change}</span>
      <span className="flex flex-col items-end text-right">
        <span className="num text-base font-bold">{formatNumber(row.coins)}</span>
        <span className="sm:hidden">{change}</span>
      </span>
    </li>
  );
}

const ENDPOINT = "/api/v1/usta/leaderboard";

export function Leaderboard() {
  const [months] = useState(() => recentPeriods());
  const [period, setPeriod] = useState(months[0].value);
  const { state, params: { search, limit, offset } } = useList({ filters: { period }, pageSize: PAGE_SIZE });
  const current = period === months[0].value;

  const board = $api.useQuery("get", ENDPOINT, { params: { query: { period, limit: PODIUM } } });
  // Qidiruvda birinchi uchlik ham ro'yxatda chiqadi, aks holda u shohsupada turadi
  const list = $api.useQuery("get", ENDPOINT, {
    params: { query: { period, search, limit, offset: search ? offset : offset + PODIUM } },
  }, { placeholderData: keepPreviousData });

  return (
    <>
      <UstaHeader title={`${monthName(period)} reytingi`} subtitle={current ? `Oy oxirigacha ${daysLeftInMonth()} kun` : "Oy yakunlangan"} back="/kabinet" />
      <div className="mt-2 flex flex-wrap gap-3">
        <CompactSelect label="Oy" options={months} value={period} onChange={setPeriod} />
        <SearchBar label="Usta yoki viloyat" value={state.search} onChange={state.setSearch} />
      </div>
      <QueryView query={board} skeleton={<SkeletonLoader className="mt-6 h-96" />}>
        {({ top, me, prizes, participants }) => participants === 0 ? (
          <div className="panel mt-6"><EmptyState icon={Trophy} title="Bu oyda hali coin yo'q" text="IRONEX ustalarga coin bergach, reyting paydo bo'ladi." /></div>
        ) : (
          <>
            {!search && (
              <section className="mt-6 overflow-hidden rounded-t-lg border border-b-0 border-line bg-linear-to-b from-card to-black px-3 pt-6 sm:px-8">
                <Podium top={top} prizes={prizes} />
              </section>
            )}
            {current && me.to_next !== null && (
              <p className={cn("flex min-h-13 items-center justify-center gap-2.5 border border-gold/45 bg-gold/10 px-4 text-center font-medium", search && "mt-4 rounded-t-lg")}>
                <Trophy className="size-5 text-gold" aria-hidden />
                <span>{me.rank ? `${me.rank - 1}-o'ringacha` : "Reytingga kirishgacha"} <strong className="num text-gold-light">{formatNumber(me.to_next)}</strong> coin</span>
              </p>
            )}
            <section className="panel overflow-hidden rounded-t-none" aria-busy={list.isPlaceholderData}>
              <QueryView query={list} skeleton={<SkeletonLoader className="h-72 rounded-none" />}>
                {({ top: rows, count }) => {
                  const listed = search ? count : count - PODIUM;
                  if (rows.length === 0) {
                    return search ? <EmptyState icon={Trophy} title="Usta topilmadi" text="Boshqa ism yoki viloyat yozib ko'ring." /> : null;
                  }
                  return (
                    <div className={cn("transition-opacity", list.isPlaceholderData && "opacity-60")}>
                      <ol className="divide-y divide-line">{rows.map((row) => <RankItem key={row.rank} row={row} current={current} />)}</ol>
                      <Pagination page={state.page} pageCount={Math.max(1, Math.ceil(listed / PAGE_SIZE))} total={count} onChange={state.setPage} />
                    </div>
                  );
                }}
              </QueryView>
            </section>
          </>
        )}
      </QueryView>
      <p className="mt-3 text-small text-muted">Reyting shu oyda IRONEX bergan coin bo'yicha tuziladi. Sarflangan coin o'rinni tushirmaydi.</p>
    </>
  );
}
