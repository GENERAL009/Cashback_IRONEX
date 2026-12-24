"use client";

import { LevelPlate } from "@/components/brand/level";
import { Select } from "@/components/ui/field";
import { GiftImage } from "@/features/gifts/gift-image";
import { saveLevels } from "@/lib/demo/actions";
import { useDemo } from "@/lib/demo/store";
import type { LevelKey } from "@/lib/domain/types";
import { formatNumber } from "@/lib/format";
import { useAction } from "@/lib/use-action";

export function LevelRewards() {
  const levels = useDemo((state) => state.levels);
  const gifts = useDemo((state) => state.gifts);
  const { run, pending } = useAction();

  const assign = (key: LevelKey, giftId: string) => run(
    () => saveLevels(levels.map((level) => (level.key === key ? { ...level, giftId: giftId || null } : level))),
    "Bosqich sovg'asi saqlandi",
  );

  return (
    <>
      <p className="mb-4 text-muted">Usta bosqichga yetganda sovg'a bepul ochiladi va bir marta beriladi.</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:gap-6 2xl:grid-cols-4">
        {levels.map((level) => {
          const gift = gifts.find((item) => item.id === level.giftId);
          return (
            <section key={level.key} aria-label={level.name} className="panel overflow-hidden">
              <div className="relative">
                {gift ? <GiftImage src={gift.image} alt={gift.name} className="aspect-[16/9]" /> : <div className="grid aspect-[16/9] place-items-center bg-black text-muted">Sovg'a biriktirilmagan</div>}
                <LevelPlate level={level} className="absolute left-4 top-4 w-17" />
              </div>
              <div className="space-y-3 border-t border-line p-4">
                <p className="text-muted">{level.minBall ? <><span className="num font-semibold text-ink">{formatNumber(level.minBall)}</span> balldan</> : "Ro'yxatdan o'tganda"}</p>
                <Select
                  label={`${level.name} sovg'asi`}
                  placeholder="Sovg'a yo'q"
                  options={gifts.map(({ id, name }) => ({ value: id, label: name }))}
                  value={level.giftId ?? ""}
                  disabled={pending}
                  onChange={(event) => assign(level.key, event.target.value)}
                />
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
