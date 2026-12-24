"use client";

import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { LevelMedal } from "@/components/brand/level";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { cn } from "@/lib/cn";
import { claimGift, findMe } from "@/lib/demo/actions";
import { ME_ID } from "@/lib/demo/data";
import { useDemo } from "@/lib/demo/store";
import { CLAIM_STATUS } from "@/lib/domain/labels";
import type { Gift } from "@/lib/domain/types";
import { formatNumber } from "@/lib/format";
import { GiftImage } from "./gift-image";

export function LevelGifts() {
  const me = useDemo(findMe);
  const levels = useDemo((state) => state.levels);
  const gifts = useDemo((state) => state.gifts);
  const claims = useDemo((state) => state.claims);
  const [selected, setSelected] = useState<Gift | null>(null);
  const currentIndex = levels.findIndex((level) => level.key === me.level);

  return (
    <>
      <ol className="relative space-y-3">
        <span className="absolute bottom-10 left-6 top-10 w-px bg-line-strong" aria-hidden />
        {levels.map((level, index) => {
          const locked = index > currentIndex;
          const gift = gifts.find((item) => item.id === level.giftId);
          const claim = gift && claims.find((item) => item.ustaId === ME_ID && item.giftId === gift.id && item.source === "level" && item.status !== "rejected");
          return (
            <li key={level.key} className="relative flex items-stretch gap-3 sm:gap-5">
              <LevelMedal level={level.key} locked={locked} className="z-[1] my-auto" />
              <article className={cn("panel flex min-h-28 min-w-0 flex-1 overflow-hidden", index === currentIndex && "border-gold/60")}>
                <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 p-4">
                  <p className="flex flex-wrap items-center gap-2 text-small text-muted">
                    {level.name}
                    {index === currentIndex && <span className="font-semibold text-gold-light">Sizning bosqichingiz</span>}
                  </p>
                  <h3 className="font-semibold sm:text-h3">{gift?.name ?? "Boshlang'ich bosqich"}</h3>
                  {!gift && <p className="flex items-center gap-1.5 text-small text-success"><CircleCheck className="size-4" aria-hidden />O'tilgan</p>}
                  {gift && locked && <p className="text-small text-muted"><span className="num font-semibold text-ink">{formatNumber(level.minBall - me.ball)}</span> ball qoldi</p>}
                  {gift && !locked && (
                    claim
                      ? <Link href={`/kabinet/sovgalar/${claim.id}`} className="mt-1 inline-flex min-h-11 items-center gap-3 font-semibold text-gold-light"><StatusBadge tone={CLAIM_STATUS[claim.status].tone}>{CLAIM_STATUS[claim.status].text}</StatusBadge>Ko'rish</Link>
                      : <Button className="mt-1.5 self-start" onClick={() => setSelected(gift)}>Olish</Button>
                  )}
                </div>
                {gift && <GiftImage src={gift.image} alt="" sizes="12rem" className={cn("w-32 shrink-0 sm:w-48", locked && "opacity-55 grayscale-[.6]")} />}
              </article>
            </li>
          );
        })}
      </ol>
      <ConfirmationDialog
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected?.name ?? ""}
        description="Bosqich sovg'asi bepul va bir marta beriladi. Operator tasdiqlagach, olib ketish kodini yuboramiz."
        confirmLabel="Olish"
        success="So'rov yuborildi"
        onConfirm={() => claimGift(selected!.id, "level")}
      />
    </>
  );
}
