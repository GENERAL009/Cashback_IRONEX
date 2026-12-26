"use client";

import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { LevelMedal } from "@/components/brand/level";
import { QueryView } from "@/components/ui/query-view";
import { StatusBadge } from "@/components/ui/status-badge";
import { $api } from "@/lib/api/query";
import type { Claim, Level, UstaMe } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { CLAIM_STATUS } from "@/lib/domain/labels";
import { formatNumber } from "@/lib/format";
import { GiftImage } from "./gift-image";
import { RequestGift } from "./request-gift";

type Gift = Level["gifts"][number];

function GiftAction({ claim }: { claim: Claim }) {
  if (claim.status === "unlocked") {
    return (
      <>
        {claim.reason && <p className="text-small text-muted">Avvalgi so'rov rad etildi: {claim.reason}</p>}
        <RequestGift claim={claim} className="mt-1.5 self-start" />
      </>
    );
  }
  return (
    <Link href={`/kabinet/sovgalar/${claim.id}`} className="mt-1 inline-flex min-h-11 items-center gap-3 font-semibold text-gold-light">
      <StatusBadge {...CLAIM_STATUS[claim.status]} />Ko'rish
    </Link>
  );
}

function LevelCard({ level, gift, claim, remaining, current }: { level: Level; gift?: Gift; claim?: Claim; remaining: number; current: boolean }) {
  const locked = remaining > 0;
  return (
    <li className="relative flex items-stretch gap-3 sm:gap-5">
      <LevelMedal level={level} locked={locked} className="z-[1] my-auto" />
      <article className={cn("panel flex min-h-28 min-w-0 flex-1 overflow-hidden", current && "border-gold/60")}>
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 p-4">
          <p className="flex flex-wrap items-center gap-2 text-small text-muted">
            {level.name}
            {current && <span className="font-semibold text-gold-light">Sizning bosqichingiz</span>}
          </p>
          <h3 className="font-semibold sm:text-h3">{gift?.name ?? (level.min_ball === 0 ? "Boshlang'ich bosqich" : "Sovg'a tez orada")}</h3>
          {locked
            ? <p className="text-small text-muted"><span className="num font-semibold text-ink">{formatNumber(remaining)}</span> ball qoldi</p>
            : claim
              ? <GiftAction claim={claim} />
              : <p className="flex items-center gap-1.5 text-small text-success"><CircleCheck className="size-4" aria-hidden />O'tilgan</p>}
        </div>
        {gift && <GiftImage src={gift.image_url} alt="" eager className={cn("w-32 shrink-0 sm:w-48", locked && "opacity-55 grayscale-[.6]")} />}
      </article>
    </li>
  );
}

export function LevelGifts({ me, claims }: { me: UstaMe; claims: Claim[] }) {
  const levels = $api.useQuery("get", "/api/v1/usta/levels");
  return (
    <QueryView query={levels}>
      {(list) => (
        <ol className="relative space-y-3">
          <span className="absolute bottom-10 left-6 top-10 w-px bg-line-strong" aria-hidden />
          {/* Bitta bosqichda bir nechta sovg'a bo'lishi mumkin, sovg'asiz bosqich ham ko'rinadi */}
          {list.flatMap((level) => (level.gifts.length ? level.gifts : [undefined]).map((gift) => (
            <LevelCard
              key={`${level.id}-${gift?.id ?? ""}`}
              level={level}
              gift={gift}
              claim={claims.find((claim) => claim.source === "level" && claim.gift_id === gift?.id)}
              remaining={level.min_ball - me.ball}
              current={level.name === me.level.name}
            />
          )))}
        </ol>
      )}
    </QueryView>
  );
}
