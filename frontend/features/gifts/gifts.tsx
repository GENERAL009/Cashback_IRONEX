"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { UstaHeader } from "@/components/layout/usta-header";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { Tabs } from "@/components/ui/tabs";
import { ME_ID } from "@/lib/demo/data";
import { useDemo } from "@/lib/demo/store";
import { CLAIM_STATUS } from "@/lib/domain/labels";
import { formatDate } from "@/lib/format";
import { CoinShop } from "./coin-shop";
import { LevelGifts } from "./level-gifts";

function MyClaims() {
  const claims = useDemo((state) => state.claims).filter((claim) => claim.ustaId === ME_ID);
  const gifts = useDemo((state) => state.gifts);
  if (claims.length === 0) return null;
  return (
    <Card title="Sovg'alarim" className="mt-6" flush>
      <ul className="divide-y divide-line">
        {claims.map((claim) => (
          <li key={claim.id}>
            <Link href={`/kabinet/sovgalar/${claim.id}`} className="flex min-h-16 items-center gap-3 px-4 py-2 hover:bg-surface sm:px-5">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{gifts.find((gift) => gift.id === claim.giftId)?.name ?? "Sovg'a"}</span>
                <span className="num text-small text-muted">{formatDate(claim.createdAt)}</span>
              </span>
              <StatusBadge tone={CLAIM_STATUS[claim.status].tone}>{CLAIM_STATUS[claim.status].text}</StatusBadge>
              <ChevronRight className="size-4.5 text-muted" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

type Tab = "levels" | "shop";

export function Gifts({ initialTab }: { initialTab: Tab }) {
  const [tab, setTab] = useState(initialTab);
  const router = useRouter();
  return (
    <>
      <UstaHeader title="Sovg'alar" back="/kabinet" />
      <Tabs
        label="Sovg'a turi"
        value={tab}
        onChange={(next) => {
          setTab(next);
          router.replace(next === "shop" ? "/kabinet/sovgalar?tab=dokon" : "/kabinet/sovgalar", { scroll: false });
        }}
        tabs={[{ key: "levels", label: "Bosqich sovg'alari" }, { key: "shop", label: "Coin do'koni" }]}
      >
        {tab === "levels" ? <LevelGifts /> : <CoinShop />}
      </Tabs>
      <MyClaims />
    </>
  );
}
