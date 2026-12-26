"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { UstaHeader } from "@/components/layout/usta-header";
import { Card } from "@/components/ui/card";
import { QueryView } from "@/components/ui/query-view";
import { StatusBadge } from "@/components/ui/status-badge";
import { useMe } from "@/lib/api/query";
import type { Claim } from "@/lib/api/types";
import { CLAIM_STATUS } from "@/lib/domain/labels";
import { formatDate } from "@/lib/format";
import { CoinShop } from "./coin-shop";
import { useClaims } from "./use-claims";

function MyClaims({ claims }: { claims: Claim[] }) {
  if (claims.length === 0) return null;
  return (
    <Card title="Sovg'alarim" className="mt-6" flush>
      <ul className="divide-y divide-line">
        {claims.map((claim) => (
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

export function Gifts() {
  const me = useMe();
  const claims = useClaims();
  return (
    <>
      <UstaHeader title="Sovg'alar" back="/kabinet" />
      <QueryView query={me}>{(data) => <CoinShop balance={data.coin_balance} />}</QueryView>
      <MyClaims claims={claims} />
    </>
  );
}
