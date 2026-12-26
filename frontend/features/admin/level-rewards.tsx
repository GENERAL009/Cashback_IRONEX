"use client";

import { LevelPlate } from "@/components/brand/level";
import { Select } from "@/components/ui/field";
import { QueryView } from "@/components/ui/query-view";
import { GiftImage } from "@/features/gifts/gift-image";
import { api } from "@/lib/api/client";
import { useSession } from "@/lib/api/session";
import type { StaffLevel } from "@/lib/api/types";
import { formatNumber } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { toOptions, useGifts, useLevels } from "./lists";

function LevelReward({ level }: { level: StaffLevel }) {
  const { isAdmin } = useSession();
  const gifts = useGifts();
  const { run, pending } = useAction();
  const gift = level.gifts.at(0);
  const assign = (id: string) => run(
    () => api.PATCH("/api/v1/staff/levels/{level_id}", { params: { path: { level_id: level.id } }, body: { gift_ids: id ? [id] : [] } }),
    "Bosqich sovg'asi saqlandi",
  );
  return (
    <section aria-label={level.name} className="panel overflow-hidden">
      <div className="relative">
        {gift ? <GiftImage src={gift.image_url} alt={gift.name} className="aspect-[16/9]" /> : <div className="grid aspect-[16/9] place-items-center bg-black pl-16 text-muted">Sovg'a biriktirilmagan</div>}
        <LevelPlate level={level} className="absolute left-4 top-4 w-17" />
      </div>
      <div className="space-y-3 border-t border-line p-4">
        <p className="text-muted">{level.min_ball ? <><span className="num font-semibold text-ink">{formatNumber(level.min_ball)}</span> balldan</> : "Ro'yxatdan o'tganda"}</p>
        <Select label={`${level.name} sovg'asi`} placeholder="Sovg'a yo'q" options={toOptions(gifts)} value={gift?.id ?? ""} disabled={pending || !isAdmin} onChange={(event) => assign(event.target.value)} />
      </div>
    </section>
  );
}

export function LevelRewards() {
  const levels = useLevels();
  return (
    <>
      <p className="mb-4 text-muted">Usta bosqichga yetganda sovg'a bepul ochiladi va bir marta beriladi. O'zgarish bu bosqichga keyin yetgan ustalarga ta'sir qiladi.</p>
      <QueryView query={levels}>
        {(list) => <div className="grid gap-4 sm:grid-cols-2 lg:gap-6 2xl:grid-cols-4">{list.map((level) => <LevelReward key={level.id} level={level} />)}</div>}
      </QueryView>
    </>
  );
}
