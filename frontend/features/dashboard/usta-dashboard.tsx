"use client";

import { ChevronRight, LifeBuoy, type LucideIcon, PackageCheck, Ticket, Trophy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { CoinBalance } from "@/components/brand/coin";
import { RoofMark } from "@/components/brand/logo";
import { UstaHeader } from "@/components/layout/usta-header";
import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { ClientDetails } from "@/features/clients/client-details";
import { NewClientButton } from "@/features/clients/client-form";
import { ClientRow } from "@/features/clients/client-row";
import { useMyClients } from "@/features/clients/use-my-clients";
import { rankUstas } from "@/features/leaderboard/ranking";
import { TransactionList } from "@/features/wallet/transaction-list";
import { findMe } from "@/lib/demo/actions";
import { ME_ID } from "@/lib/demo/data";
import { CURRENT_MONTH } from "@/lib/demo/data/ustas";
import { useDemo } from "@/lib/demo/store";
import { levelProgress } from "@/lib/domain/rules";
import { formatNumber, formatRate } from "@/lib/format";

function Shortcut({ href, icon: Icon, children }: { href: string; icon: LucideIcon; children: string }) {
  return (
    <Link href={href} className="flex min-h-14 items-center gap-3 px-4 font-medium transition-colors hover:bg-surface sm:px-5">
      <Icon className="size-5.5 shrink-0 text-gold" aria-hidden />
      <span className="flex-1">{children}</span>
      <ChevronRight className="size-4.5 text-muted" aria-hidden />
    </Link>
  );
}

const moreLink = (href: string) => (
  <Link href={href} className="inline-flex min-h-11 items-center text-small font-semibold text-gold-light hover:underline">Hammasi</Link>
);

export function UstaDashboard() {
  const me = useDemo(findMe);
  const levels = useDemo((state) => state.levels);
  const ustas = useDemo((state) => state.ustas);
  const spins = useDemo((state) => state.spins);
  const claims = useDemo((state) => state.claims);
  const transactions = useDemo((state) => state.transactions);
  const clients = useMyClients();
  const [openId, setOpenId] = useState<string | null>(null);

  const { current, next, remaining, percent } = levelProgress(levels, me.level, me.ball);
  const rank = rankUstas(ustas, CURRENT_MONTH).find(({ usta }) => usta.id === ME_ID)?.rank;
  const readyClaim = claims.find((claim) => claim.ustaId === ME_ID && claim.status === "ready");

  return (
    <>
      <UstaHeader title={`Salom, ${me.name.split(" ")[0]}`} leading={<RoofMark className="w-9 shrink-0 lg:hidden" />} />
      {/* Telefonda bloklar bitta ustunda `order` tartibida, keng ekranda ikki ustunda turadi */}
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[1.25fr_1fr] lg:items-start lg:gap-6">
        <div className="contents lg:block lg:space-y-6">
          <section className="order-1 py-4 sm:py-6"><CoinBalance balance={me.balance} pending={me.pending} /></section>
          <Card className="order-2">
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h2 className="text-h3 font-bold">{current.name}, {formatRate(current.rateBps)}</h2>
              <span className="num text-small text-muted">{formatNumber(me.ball)} ball</span>
            </div>
            <ProgressBar percent={percent} label="Keyingi bosqichgacha" />
            <p className="mt-3 text-muted">
              {next ? <>{next.name}gacha <strong className="num text-ink">{formatNumber(remaining)}</strong> ball</> : "Siz eng yuqori bosqichdasiz"}
            </p>
          </Card>
          <NewClientButton label="Mijoz yozdirish" className="order-3 w-full" />
          <Card title="So'nggi harakatlar" action={moreLink("/kabinet/tarix")} flush className="order-5">
            <TransactionList transactions={transactions.slice(0, 4)} />
          </Card>
        </div>
        <div className="contents lg:block lg:space-y-6">
          <Card flush className="order-4 overflow-hidden">
            <div className="divide-y divide-line">
              {readyClaim && <Shortcut href={`/kabinet/sovgalar/${readyClaim.id}`} icon={PackageCheck}>Sovg'angiz tayyor</Shortcut>}
              <Shortcut href="/kabinet/ruletka" icon={LifeBuoy}>{spins > 0 ? `${spins} ta bepul spin` : "Ruletka"}</Shortcut>
              {rank && <Shortcut href="/kabinet/reyting" icon={Trophy}>{`Reytingda ${rank}-o'rin`}</Shortcut>}
              <Shortcut href="/kabinet/promokod" icon={Ticket}>Promokod kiritish</Shortcut>
            </div>
          </Card>
          <Card title="So'nggi mijozlar" action={moreLink("/kabinet/mijozlar")} flush className="order-6">
            <ul className="divide-y divide-line">
              {clients.slice(0, 4).map(({ client, coins }) => (
                <li key={client.id}><ClientRow client={client} coins={coins} onOpen={() => setOpenId(client.id)} /></li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
      <ClientDetails item={clients.find(({ client }) => client.id === openId)} onClose={() => setOpenId(null)} />
    </>
  );
}
