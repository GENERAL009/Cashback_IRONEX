"use client";

import { CalendarClock, ChevronRight, Gift, LifeBuoy, type LucideIcon, PackageCheck, Ticket, Trophy } from "lucide-react";
import Link from "next/link";
import { CoinBalance } from "@/components/brand/coin";
import { LevelMedal } from "@/components/brand/level";
import { LogoMark } from "@/components/brand/logo";
import { UstaHeader } from "@/components/layout/usta-header";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { QueryView } from "@/components/ui/query-view";
import { EmptyState, ListSkeleton } from "@/components/ui/states";
import { TransactionList } from "@/features/wallet/transaction-list";
import { $api, useMe } from "@/lib/api/query";
import type { UstaMe } from "@/lib/api/types";
import { levelPercent } from "@/lib/domain/rules";
import { formatDate, formatNumber } from "@/lib/format";
import { InstallApp } from "./install-app";

const RECENT = 5;

function Shortcut({ href, icon: Icon, children }: { href: string; icon: LucideIcon; children: string }) {
  return (
    <Link href={href} className="flex min-h-14 items-center gap-3 px-4 font-medium transition-colors hover:bg-surface sm:px-5">
      <Icon className="size-5.5 shrink-0 text-gold" aria-hidden />
      <span className="flex-1">{children}</span>
      <ChevronRight className="size-4.5 text-muted" aria-hidden />
    </Link>
  );
}

function Shortcuts({ me: { spins_available: spins, features } }: { me: UstaMe }) {
  const { data: board } = $api.useQuery("get", "/api/v1/usta/leaderboard", { params: { query: { limit: 1 } } });
  const { data: ready } = $api.useQuery("get", "/api/v1/usta/gift-claims", { params: { query: { status: "ready", limit: 1 } } });
  const claim = ready?.items[0];
  return (
    <div className="divide-y divide-line">
      {claim && <Shortcut href={`/kabinet/sovgalar/${claim.id}`} icon={PackageCheck}>Sovg'angiz tayyor</Shortcut>}
      {features.roulette && <Shortcut href="/kabinet/ruletka" icon={LifeBuoy}>{spins > 0 ? `${spins} ta bepul spin` : "Ruletka"}</Shortcut>}
      <Shortcut href="/kabinet/reyting" icon={Trophy}>{board?.me.rank ? `Reytingda ${board.me.rank}-o'rin` : "Oylik reyting"}</Shortcut>
      {features.promocodes && <Shortcut href="/kabinet/promokod" icon={Ticket}>Promokod kiritish</Shortcut>}
    </div>
  );
}

function RecentTransactions() {
  const query = $api.useQuery("get", "/api/v1/usta/wallet/entries", { params: { query: { limit: RECENT } } });
  return (
    <QueryView query={query} skeleton={<ListSkeleton rows={3} />}>
      {({ items }) => items.length
        ? <TransactionList transactions={items} />
        : <EmptyState title="Harakat yo'q" text="IRONEX sizga coin berganda, shu yerda ko'rinadi." />}
    </QueryView>
  );
}

/** Bosqich davr ichida olingan coindan chiqadi: usta nima uchun tushishini ham, qanday saqlashini ham ko'radi */
function LevelCard({ me }: { me: UstaMe }) {
  const { level, next_level: next, level_drop: drop } = me;
  return (
    <Card>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-3 text-h3 font-bold"><LevelMedal level={level} />{level.name}</h2>
        <span className="text-right text-small text-muted">{me.window_days} kunda <strong className="num text-ink">{formatNumber(me.window_coins)}</strong> coin</span>
      </div>
      <ProgressBar percent={levelPercent(me)} label="Keyingi bosqichgacha" />
      <p className="mt-3 text-muted">
        {next ? <>{next.name}gacha <strong className="num text-ink">{formatNumber(next.remaining)}</strong> coin</> : "Siz eng yuqori bosqichdasiz"}
      </p>
      {drop && (
        <p className="mt-3 flex items-start gap-2 border-t border-line pt-3 text-small text-muted">
          <CalendarClock className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden />
          <span>{level.name}ni saqlash uchun <span className="num text-ink">{formatDate(drop.date)}</span> gacha <strong className="num text-ink">{formatNumber(drop.coins_needed)}</strong> coin oling, aks holda {drop.level_name}ga tushadi.</span>
        </p>
      )}
    </Card>
  );
}

const historyLink = <Link href="/kabinet/tarix" className="inline-flex min-h-11 items-center text-small font-semibold text-gold-light hover:underline">Hammasi</Link>;

function Overview({ me }: { me: UstaMe }) {
  return (
    <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr] lg:items-start lg:gap-6">
      <div className="space-y-4 lg:space-y-6">
        <section className="py-4 sm:py-6"><CoinBalance balance={me.coin_balance} /></section>
        <LevelCard me={me} />
        <ButtonLink href="/kabinet/sovgalar" size="lg" block><Gift className="size-5" aria-hidden />Sovg'a tanlash</ButtonLink>
        <InstallApp />
      </div>
      <div className="space-y-4 lg:space-y-6">
        <Card flush className="overflow-hidden"><Shortcuts me={me} /></Card>
        <Card title="So'nggi harakatlar" action={historyLink} flush><RecentTransactions /></Card>
      </div>
    </div>
  );
}

export function UstaDashboard() {
  const me = useMe();
  return (
    <>
      <UstaHeader title={me.data ? `Salom, ${me.data.first_name}` : "Salom"} leading={<LogoMark className="w-8 shrink-0 lg:hidden" />} />
      <QueryView query={me}>{(data) => <Overview me={data} />}</QueryView>
    </>
  );
}
