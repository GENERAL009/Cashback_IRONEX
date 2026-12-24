"use client";

import { RotateCw } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Toggle } from "@/components/ui/field";
import { NumberCell, NumberInput } from "@/components/ui/number-input";
import { PageHeader } from "@/components/ui/page-header";
import { PrizeWheel, rotationFor, SPIN_MS } from "@/features/roulette/prize-wheel";
import { cn } from "@/lib/cn";
import { saveRoulette } from "@/lib/demo/actions";
import { useDemo } from "@/lib/demo/store";
import { averageSpinCost, pickSegment, totalProbability } from "@/lib/domain/rules";
import type { RouletteConfig, RouletteSegment } from "@/lib/domain/types";
import { formatNumber } from "@/lib/format";
import { useAction } from "@/lib/use-action";

/** Tahrirlanayotgan g'ildirak. Sinov aylantirishi hech kimga coin yozmaydi. */
function Preview({ segments }: { segments: RouletteSegment[] }) {
  const [rotation, setRotation] = useState(0);
  const [result, setResult] = useState<RouletteSegment | null>(null);
  const [spinning, setSpinning] = useState(false);

  function spin() {
    const segment = pickSegment(segments);
    setResult(null);
    setSpinning(true);
    setRotation((from) => rotationFor(segments.indexOf(segment), segments.length, from));
    setTimeout(() => {
      setResult(segment);
      setSpinning(false);
    }, SPIN_MS);
  }

  return (
    <Card title="Ko'rinishi">
      <PrizeWheel segments={segments} rotation={rotation} winner={result?.id} className="mx-auto w-full max-w-[27rem]" />
      <div className="mt-4 flex min-h-11 flex-wrap items-center justify-center gap-4">
        <Button variant="secondary" loading={spinning} onClick={spin}>{!spinning && <RotateCw className="size-4.5" aria-hidden />}Sinab aylantirish</Button>
        <p className="text-muted" aria-live="polite">{result && <>Natija: <strong className="text-ink">{result.label}</strong></>}</p>
      </div>
    </Card>
  );
}

function PrizeCell({ segment, onChange }: { segment: RouletteSegment; onChange: (changes: Partial<RouletteSegment>) => void }) {
  if (segment.prize !== "coin") return <span className="font-medium">{segment.label}</span>;
  return (
    <span className="flex items-center gap-2.5">
      <NumberCell label={`${segment.label} coin sovrini`} value={segment.value} onChange={(value) => onChange({ value: value ?? 0, label: formatNumber(value ?? 0) })} className="max-w-30 text-right" />
      <span className="text-muted">coin</span>
    </span>
  );
}

export function RouletteAdmin() {
  const saved = useDemo((state) => state.roulette);
  const [draft, setDraft] = useState<RouletteConfig | null>(null);
  const { run, pending } = useAction();
  const config = draft ?? saved;
  const total = totalProbability(config);

  const change = (changes: Partial<RouletteConfig>) => setDraft({ ...config, ...changes });
  const changeSegment = (id: string, changes: Partial<RouletteSegment>) =>
    change({ segments: config.segments.map((segment) => (segment.id === id ? { ...segment, ...changes } : segment)) });

  async function save() {
    if (await run(() => saveRoulette(config), "Ruletka saqlandi")) setDraft(null);
  }

  return (
    <>
      <PageHeader title="Ruletka" subtitle="Yangi ustalar uchun xush kelibsiz sovg'asi" actions={<Toggle label={config.active ? "Faol" : "O'chirilgan"} checked={config.active} onChange={(active) => change({ active })} />} />
      <div className="grid items-start gap-4 lg:gap-6 xl:grid-cols-[1fr_1.15fr]">
        <Preview segments={config.segments} />
        <Card title="Sovrinlar" flush>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-line text-small text-muted">
                  <th scope="col" className="h-11 pl-4 font-medium sm:pl-5">Sovrin</th>
                  <th scope="col" className="px-3 font-medium">Ehtimol, %</th>
                  <th scope="col" className="pr-4 font-medium sm:pr-5">Qoldiq</th>
                </tr>
              </thead>
              <tbody>
                {config.segments.map((segment) => (
                  <tr key={segment.id} className="h-15 border-b border-line/70">
                    <td className="pl-4 sm:pl-5"><PrizeCell segment={segment} onChange={(changes) => changeSegment(segment.id, changes)} /></td>
                    <td className="px-3"><NumberCell label={`${segment.label}: ehtimol`} value={segment.probability} invalid={segment.probability > 100} onChange={(value) => changeSegment(segment.id, { probability: value ?? 0 })} className="max-w-24 text-right" /></td>
                    <td className="pr-4 sm:pr-5"><NumberCell label={`${segment.label}: qoldiq`} placeholder="Cheksiz" value={segment.remaining} onChange={(remaining) => changeSegment(segment.id, { remaining })} className="max-w-28 text-right" /></td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="h-13 font-semibold">
                  <td className="pl-4 sm:pl-5">Jami</td>
                  <td className="px-3" aria-live="polite"><span className={cn("num text-h3", total === 100 ? "text-success" : "text-error")}>{total}%</span></td>
                  <td className="pr-4 text-small font-normal text-error sm:pr-5">{total !== 100 && "100% bo'lsin"}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <div className="grid gap-4 border-t border-line p-4 sm:grid-cols-2 sm:p-5">
            <NumberInput label="Yangi ustaga spin soni" value={config.newUstaSpins} onChange={(newUstaSpins) => change({ newUstaSpins: newUstaSpins ?? 0 })} />
            <div>
              <p className="mb-1.5 text-small font-medium text-muted">1 spinning o'rtacha narxi</p>
              <p className="flex min-h-12 items-center"><strong className="figure text-h2">{formatNumber(averageSpinCost(config))}</strong><span className="ml-2 text-muted">so'm</span></p>
            </div>
          </div>
          <div className="flex justify-end gap-3 border-t border-line p-4 sm:px-5">
            <Button variant="ghost" disabled={!draft || pending} onClick={() => setDraft(null)}>Bekor qilish</Button>
            <Button disabled={!draft || total !== 100} loading={pending} onClick={save}>Saqlash</Button>
          </div>
        </Card>
      </div>
    </>
  );
}
