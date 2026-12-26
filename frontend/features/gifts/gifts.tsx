"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { UstaHeader } from "@/components/layout/usta-header";
import { Card } from "@/components/ui/card";
import { QueryView } from "@/components/ui/query-view";
import { StatusBadge } from "@/components/ui/status-badge";
import { Tabs } from "@/components/ui/tabs";
import { useMe } from "@/lib/api/query";
import type { Claim } from "@/lib/api/types";
import { CLAIM_STATUS } from "@/lib/domain/labels";
import { formatDate } from "@/lib/format";
import { CoinShop } from "./coin-shop";
import { LevelGifts } from "./level-gifts";
import { useClaims } from "./use-claims";

/** So'ralmagan bosqich sovg'asi yuqoridagi ro'yxatda "Olish" tugmasi bilan turadi, bu yerda takrorlanmaydi */
function MyClaims({ claims }: { claims: Claim[] }) {
  const mine = claims.filter((claim) => claim.source !== "level" || claim.status !== "unlocked");
  if (mine.length === 0) return null;
  return (
    <Card title="Sovg'alarim" className="mt-6" flush>
      <ul className="divide-y divide-line">
        {mine.map((claim) => (
          <li key={claim.id}>
            <Link href={`/kabinet/sovgalar/${claim.id}`} className="flex min-h-16 items-center gap-3 px-4 py-2 hover:bg-surface sm:px-5">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{claim.gift_name}</span>
                <span className="num text-small text-muted">{formatDate(claim.requested_at ?? claim.created_at)}</span>
              </span>
              <StatusBadge {...CLAIM_STATUS[claim.status]} />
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
  const me = useMe();
  const claims = useClaims();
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
        <QueryView query={me}>
          {(data) => tab === "levels" ? <LevelGifts me={data} claims={claims} /> : <CoinShop balance={data.coin_balance} />}
        </QueryView>
      </Tabs>
      <MyClaims claims={claims} />
    </>
  );
}
