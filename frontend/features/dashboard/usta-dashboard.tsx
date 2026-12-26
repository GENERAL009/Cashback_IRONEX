"use client";

import { ChevronRight, LifeBuoy, type LucideIcon, PackageCheck, Ticket, Trophy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { CoinBalance } from "@/components/brand/coin";
import { RoofMark } from "@/components/brand/logo";
import { UstaHeader } from "@/components/layout/usta-header";
import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { QueryView } from "@/components/ui/query-view";
import { EmptyState, ListSkeleton } from "@/components/ui/states";
import { ClientDetails } from "@/features/clients/client-details";
import { NewClientButton } from "@/features/clients/client-form";
import { ClientRow } from "@/features/clients/client-row";
import { TransactionList } from "@/features/wallet/transaction-list";
import { $api, useMe } from "@/lib/api/query";
import type { Lead, UstaMe } from "@/lib/api/types";
import { levelPercent } from "@/lib/domain/rules";
import { formatNumber, formatRate } from "@/lib/format";

const RECENT = { params: { query: { limit: 4 } } };

function Shortcut({ href, icon: Icon, children }: { href: string; icon: LucideIcon; children: string }) {
  return (
    <Link href={href} className="flex min-h-14 items-center gap-3 px-4 font-medium transition-colors hover:bg-surface sm:px-5">
      <Icon className="size-5.5 shrink-0 text-gold" aria-hidden />
      <span className="flex-1">{children}</span>
      <ChevronRight className="size-4.5 text-muted" aria-hidden />
    </Link>
  );
}

function Shortcuts({ spins }: { spins: number }) {
  const { data: board } = $api.useQuery("get", "/api/v1/usta/leaderboard", { params: { query: { limit: 1 } } });
  const { data: ready } = $api.useQuery("get", "/api/v1/usta/gift-claims", { params: { query: { status: "ready", limit: 1 } } });
  const claim = ready?.items[0];
  return (
    <div className="divide-y divide-line">
      {claim && <Shortcut href={`/kabinet/sovgalar/${claim.id}`} icon={PackageCheck}>Sovg'angiz tayyor</Shortcut>}
      <Shortcut href="/kabinet/ruletka" icon={LifeBuoy}>{spins > 0 ? `${spins} ta bepul spin` : "Ruletka"}</Shortcut>
      <Shortcut href="/kabinet/reyting" icon={Trophy}>{board?.me.rank ? `Reytingda ${board.me.rank}-o'rin` : "Oylik reyting"}</Shortcut>
      <Shortcut href="/kabinet/promokod" icon={Ticket}>Promokod kiritish</Shortcut>
    </div>
  );
}

function RecentTransactions() {
  const query = $api.useQuery("get", "/api/v1/usta/wallet/entries", RECENT);
  return (
    <QueryView query={query} skeleton={<ListSkeleton rows={3} />}>
      {({ items }) => items.length
        ? <TransactionList transactions={items} />
        : <EmptyState title="Harakat yo'q" text="Birinchi zakaz bajarilgach, coin shu yerda ko'rinadi." />}
    </QueryView>
  );
}

function RecentClients({ onOpen }: { onOpen: (lead: Lead) => void }) {
  const query = $api.useQuery("get", "/api/v1/usta/leads", RECENT);
  return (
    <QueryView query={query} skeleton={<ListSkeleton rows={3} />}>
      {({ items }) => items.length ? (
        <ul className="divide-y divide-line">
          {items.map((lead) => <li key={lead.id}><ClientRow lead={lead} onOpen={() => onOpen(lead)} /></li>)}
        </ul>
      ) : <EmptyState title="Mijoz yo'q" text="Birinchi mijozingizni yozdiring." />}
    </QueryView>
  );
}

const moreLink = (href: string) => (
  <Link href={href} className="inline-flex min-h-11 items-center text-small font-semibold text-gold-light hover:underline">Hammasi</Link>
);

/** Telefonda bloklar bitta ustunda `order` tartibida, keng ekranda ikki ustunda turadi */
function Overview({ me }: { me: UstaMe }) {
  const [opened, setOpened] = useState<Lead | null>(null);
  const { level, next_level: next } = me;
  return (
    <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[1.25fr_1fr] lg:items-start lg:gap-6">
      <div className="contents lg:block lg:space-y-6">
        <section className="order-1 py-4 sm:py-6"><CoinBalance balance={me.coin_balance} pending={me.coin_pending} /></section>
        <Card className="order-2">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="text-h3 font-bold">{level.name}, {formatRate(level.rate_bps ?? 0)}</h2>
            <span className="num text-small text-muted">{formatNumber(me.ball)} ball</span>
          </div>
          <ProgressBar percent={levelPercent(me)} label="Keyingi bosqichgacha" />
          <p className="mt-3 text-muted">
            {next ? <>{next.name}gacha <strong className="num text-ink">{formatNumber(next.remaining)}</strong> ball</> : "Siz eng yuqori bosqichdasiz"}
          </p>
        </Card>
        <NewClientButton label="Mijoz yozdirish" className="order-3 w-full" />
        <Card title="So'nggi harakatlar" action={moreLink("/kabinet/tarix")} flush className="order-5"><RecentTransactions /></Card>
      </div>
      <div className="contents lg:block lg:space-y-6">
        <Card flush className="order-4 overflow-hidden"><Shortcuts spins={me.spins_available} /></Card>
        <Card title="So'nggi mijozlar" action={moreLink("/kabinet/mijozlar")} flush className="order-6"><RecentClients onOpen={setOpened} /></Card>
      </div>
      {opened && <ClientDetails lead={opened} onClose={() => setOpened(null)} />}
    </div>
  );
}

export function UstaDashboard() {
  const me = useMe();
  return (
    <>
      <UstaHeader title={me.data ? `Salom, ${me.data.first_name}` : "Salom"} leading={<RoofMark className="w-9 shrink-0 lg:hidden" />} />
      <QueryView query={me}>{(data) => <Overview me={data} />}</QueryView>
    </>
  );
}
