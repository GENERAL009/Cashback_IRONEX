"use client";

import { Plus, RotateCw } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Toggle } from "@/components/ui/field";
import { NumberInput } from "@/components/ui/number-input";
import { PageHeader } from "@/components/ui/page-header";
import { QueryView } from "@/components/ui/query-view";
import { PrizeWheel, rotationFor, SPIN_MS } from "@/features/roulette/prize-wheel";
import { type Prize, prizeLabel } from "@/features/roulette/prizes";
import { api, unwrap } from "@/lib/api/client";
import { $api } from "@/lib/api/query";
import { useSession } from "@/lib/api/session";
import type { Campaign } from "@/lib/api/types";
import { averageSpinCost, FULL_WEIGHT, pickPrize } from "@/lib/domain/rules";
import { formatNumber } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { useGifts } from "./lists";
import { type PrizeRow, RoulettePrizes } from "./roulette-prizes";

type Draft = Pick<Campaign, "name" | "new_usta_spins" | "spin_ttl_days"> & { segments: PrizeRow[] };

const VERSIONS = 50;
const MAX_ROWS = 12;
const NEW_ROW: PrizeRow = { prize_type: "coin", value: 0, gift_id: null, weight: 0, remaining: null };
const EMPTY: Draft = { name: "Xush kelibsiz sovg'asi", new_usta_spins: 1, spin_ttl_days: 30, segments: [{ ...NEW_ROW, value: 5000, weight: FULL_WEIGHT }, { ...NEW_ROW, value: 10_000 }] };

const toDraft = ({ name, new_usta_spins, spin_ttl_days, segments }: Campaign): Draft => ({
  name, new_usta_spins, spin_ttl_days,
  segments: segments.map(({ prize_type, value, gift_id, weight, remaining }) => ({ prize_type, value, gift_id, weight, remaining })),
});

const isComplete = ({ segments }: Draft) =>
  segments.reduce((sum, { weight }) => sum + weight, 0) === FULL_WEIGHT &&
  segments.every(({ prize_type, gift_id, value }) => (prize_type === "gift" ? gift_id !== null : value > 0));

/** Tahrirlanayotgan g'ildirak. Sinov aylantirishi hech kimga coin yozmaydi. */
function Preview({ prizes, rows }: { prizes: Prize[]; rows: PrizeRow[] }) {
  const [rotation, setRotation] = useState(0);
  const [winner, setWinner] = useState<number | undefined>();
  const [spinning, setSpinning] = useState(false);

  function spin() {
    const index = pickPrize(rows);
    setWinner(undefined);
    setSpinning(true);
    setRotation((from) => rotationFor(index, rows.length, from));
    setTimeout(() => {
      setWinner(index);
      setSpinning(false);
    }, SPIN_MS);
  }

  return (
    <Card title="Ko'rinishi">
      <PrizeWheel segments={prizes} rotation={rotation} winner={winner} className="mx-auto w-full max-w-[27rem]" />
      <div className="mt-4 flex min-h-11 flex-wrap items-center justify-center gap-4">
        <Button variant="secondary" loading={spinning} onClick={spin}>{!spinning && <RotateCw className="size-4.5" aria-hidden />}Sinab aylantirish</Button>
        <p className="text-muted" aria-live="polite">{winner !== undefined && prizes[winner] && <>Natija: <strong className="text-ink">{prizeLabel(prizes[winner])}</strong></>}</p>
      </div>
    </Card>
  );
}

function RouletteEditor({ campaign }: { campaign?: Campaign }) {
  const { isAdmin } = useSession();
  const gifts = useGifts();
  const [draft, setDraft] = useState<Draft | null>(campaign ? null : EMPTY);
  const { run, pending } = useAction();
  const config = draft ?? toDraft(campaign!);
  const active = campaign?.is_active ?? false;

  const change = (changes: Partial<Draft>) => setDraft({ ...config, ...changes });
  const giftName = (id: string | null) => gifts.find((gift) => gift.id === id)?.name ?? campaign?.segments.find((segment) => segment.gift_id === id)?.gift_name ?? null;
  const prizes = config.segments.map(({ prize_type, value, gift_id }) => ({ prize_type, value, gift_name: giftName(gift_id) }));

  /** Har saqlash yangi versiya: eski yutuqlar qaysi sozlamada bo'lgani tarixda qoladi */
  async function save() {
    const saved = await run(async () => {
      const { id } = await unwrap(api.POST("/api/v1/staff/roulette/campaigns", { body: config }));
      if (active) await api.POST("/api/v1/staff/roulette/campaigns/{campaign_id}/activate", { params: { path: { campaign_id: id } } });
    }, "Ruletka saqlandi");
    if (saved) setDraft(null);
  }

  const toggle = (on: boolean) => run(() => {
    const params = { path: { campaign_id: campaign!.id } };
    return on
      ? api.POST("/api/v1/staff/roulette/campaigns/{campaign_id}/activate", { params })
      : api.POST("/api/v1/staff/roulette/campaigns/{campaign_id}/deactivate", { params });
  }, on ? "Ruletka yoqildi" : "Ruletka o'chirildi, ustalarning spinlari saqlanadi");

  return (
    <>
      <PageHeader
        title="Ruletka"
        subtitle={campaign ? `${campaign.version}-versiya, ${formatNumber(campaign.spins_count)} marta aylantirilgan` : "Hali sozlanmagan"}
        actions={<Toggle label={active ? "Faol" : "O'chirilgan"} checked={active} disabled={!isAdmin || !campaign || pending} onChange={toggle} />}
      />
      <div className="grid grid-cols-1 items-start gap-4 lg:gap-6 xl:grid-cols-[1fr_1.25fr]">
        <Preview key={config.segments.length} prizes={prizes} rows={config.segments} />
        <Card title="Sovrinlar" flush action={isAdmin && config.segments.length < MAX_ROWS && <Button variant="ghost" size="sm" onClick={() => change({ segments: [...config.segments, NEW_ROW] })}><Plus className="size-4" aria-hidden />Sovrin qo'shish</Button>}>
          <RoulettePrizes rows={config.segments} gifts={gifts} disabled={!isAdmin} onChange={(segments) => change({ segments })} />
          <div className="grid gap-4 border-t border-line p-4 sm:grid-cols-3 sm:p-5">
            <NumberInput label="Yangi ustaga spin soni" value={config.new_usta_spins} disabled={!isAdmin} onChange={(spins) => change({ new_usta_spins: spins ?? 0 })} />
            <NumberInput label="Spin amal qiladi, kun" value={config.spin_ttl_days} disabled={!isAdmin} onChange={(days) => change({ spin_ttl_days: days ?? 0 })} />
            <div>
              <p className="mb-1.5 text-small font-medium text-muted">1 spinning o'rtacha narxi</p>
              <p className="flex min-h-12 items-center"><strong className="figure text-h2">{formatNumber(averageSpinCost(config.segments))}</strong><span className="ml-2 text-muted">coin</span></p>
            </div>
          </div>
          {isAdmin && (
            <div className="flex justify-end gap-3 border-t border-line p-4 sm:px-5">
              {campaign && <Button variant="ghost" disabled={!draft || pending} onClick={() => setDraft(null)}>Bekor qilish</Button>}
              <Button disabled={!draft || !isComplete(config)} loading={pending} onClick={save}>Saqlash</Button>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}

export function RouletteAdmin() {
  const query = $api.useQuery("get", "/api/v1/staff/roulette/campaigns", { params: { query: { limit: VERSIONS } } });
  return (
    <QueryView query={query}>
      {({ items }) => <RouletteEditor campaign={items.find((item) => item.is_active) ?? items.at(0)} />}
    </QueryView>
  );
}
