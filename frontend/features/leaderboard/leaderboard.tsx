"use client";

import { Trophy } from "lucide-react";
import { useState } from "react";
import { LevelBadge } from "@/components/brand/level";
import { UstaHeader } from "@/components/layout/usta-header";
import { FilterSelect } from "@/components/ui/filter-select";
import { Pagination } from "@/components/ui/pagination";
import { SearchBar } from "@/components/ui/search-bar";
import { EmptyState } from "@/components/ui/states";
import { cn } from "@/lib/cn";
import { DEMO_NOW, ME_ID } from "@/lib/demo/data";
import { CURRENT_MONTH, RANKING_MONTHS, type RankingMonth } from "@/lib/demo/data/ustas";
import { useDemo } from "@/lib/demo/store";
import { formatNumber, MONTHS, shortName } from "@/lib/format";
import { Podium } from "./podium";
import { RankChange } from "./rank-change";
import { type RankedUsta, rankUstas } from "./ranking";

const PAGE_SIZE = 10;
export const MONTH_OPTIONS = RANKING_MONTHS.map(({ id, month, year }) => ({ value: id, label: `${MONTHS[month]} ${year}` }));

function daysLeftInMonth(now: string) {
  const date = new Date(now);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate() - date.getUTCDate();
}

function RankRow({ item, current }: { item: RankedUsta; current: boolean }) {
  const { usta, rank, ball, change } = item;
  const mine = usta.id === ME_ID;
  return (
    <li
      aria-current={mine || undefined}
      className={cn(
        "grid min-h-15 grid-cols-[1.75rem_1fr_auto] items-center gap-x-3 px-4 py-2 sm:grid-cols-[2rem_1.3fr_1fr_7rem_3.5rem_5rem] sm:px-5",
        mine && "bg-linear-to-r from-gold/28 to-gold/8 shadow-[inset_3px_0_0_var(--color-gold)]",
      )}
    >
      <span className={cn("num font-bold", mine ? "text-gold-light" : "text-muted")}>{rank}.</span>
      <span className="min-w-0">
        <span className={cn("block truncate font-semibold", mine && "text-gold-light")}>{mine ? "Siz" : shortName(usta.name)}</span>
        <span className="flex flex-wrap items-center gap-x-2.5 text-small text-muted sm:hidden">
          <LevelBadge level={usta.level} />
          <span className="truncate">{usta.region}</span>
        </span>
      </span>
      <span className="hidden truncate text-muted sm:block">{usta.region}</span>
      <span className="hidden sm:block"><LevelBadge level={usta.level} /></span>
      <span className="hidden sm:block">{current && <RankChange change={change} />}</span>
      <span className="flex flex-col items-end text-right">
        <span className="num text-base font-bold">{formatNumber(ball)}</span>
        {current && <RankChange change={change} className="sm:hidden" />}
      </span>
    </li>
  );
}

export function Leaderboard() {
  const ustas = useDemo((state) => state.ustas);
  const [month, setMonth] = useState<RankingMonth>(CURRENT_MONTH);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);

  const ranking = rankUstas(ustas, month);
  const current = month === CURRENT_MONTH;
  const mine = ranking.find(({ usta }) => usta.id === ME_ID);
  const above = mine && ranking[mine.rank - 2];

  const text = query.trim().toLowerCase();
  const rest = text ? ranking.filter(({ usta }) => shortName(usta.name).toLowerCase().includes(text) || usta.region.toLowerCase().includes(text)) : ranking.slice(3);
  const pageCount = Math.max(1, Math.ceil(rest.length / PAGE_SIZE));
  const visible = rest.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const monthName = MONTHS[RANKING_MONTHS.find(({ id }) => id === month)!.month];

  return (
    <>
      <UstaHeader title={`${monthName} reytingi`} subtitle={current ? `Oy oxirigacha ${daysLeftInMonth(DEMO_NOW)} kun` : "Oy yakunlangan"} back="/kabinet" />
      <div className="mt-2 flex flex-wrap gap-3">
        <FilterSelect label="Oy" options={MONTH_OPTIONS} value={month} onChange={(value) => { setMonth(value as RankingMonth); setPage(0); }} />
        <SearchBar label="Usta yoki viloyat" value={query} onChange={(value) => { setQuery(value); setPage(0); }} />
      </div>

      {!text && (
        <section className="mt-6 overflow-hidden rounded-t-lg border border-b-0 border-line bg-linear-to-b from-card to-black px-3 pt-6 sm:px-8">
          <Podium top={ranking.slice(0, 3)} />
        </section>
      )}
      {above && current && (
        <p className={cn("flex min-h-13 items-center justify-center gap-2.5 border border-gold/45 bg-gold/10 px-4 text-center font-medium", text && "mt-4 rounded-t-lg")}>
          <Trophy className="size-5 text-gold" aria-hidden />
          <span>{above.rank}-o'ringacha <strong className="num text-gold-light">{formatNumber(above.ball - mine.ball)}</strong> ball</span>
        </p>
      )}
      <section className="panel overflow-hidden rounded-t-none">
        {visible.length ? (
          <ol className="divide-y divide-line">
            {visible.map((item) => <RankRow key={item.usta.id} item={item} current={current} />)}
          </ol>
        ) : <EmptyState icon={Trophy} title="Usta topilmadi" text="Boshqa ism yoki viloyat yozib ko'ring." />}
        {rest.length > 0 && <Pagination page={page} pageCount={pageCount} total={ranking.length} onChange={setPage} />}
      </section>
      <p className="mt-3 text-small text-muted">Reyting oylik ball bo'yicha tuziladi. Promokod va ruletka yutug'i hisobga kirmaydi.</p>
    </>
  );
}
