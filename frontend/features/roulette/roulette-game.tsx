"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Gift, LifeBuoy } from "lucide-react";
import { useState } from "react";
import { CoinIcon } from "@/components/brand/coin";
import { UstaHeader } from "@/components/layout/usta-header";
import { Button, ButtonLink } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { QueryView } from "@/components/ui/query-view";
import { EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { api, unwrap } from "@/lib/api/client";
import { useIdempotent } from "@/lib/api/idempotency";
import { $api, useMe } from "@/lib/api/query";
import type { Wheel, WheelSegment } from "@/lib/api/types";
import { formatDate, formatRate } from "@/lib/format";
import { errorText } from "@/lib/use-action";
import { PrizeWheel, rotationFor, SPIN_MS } from "./prize-wheel";
import { prizeLabel } from "./prizes";

function winText(segment: WheelSegment) {
  if (segment.prize_type === "coin") return `Tabriklaymiz! ${prizeLabel(segment)} coin`;
  if (segment.prize_type === "spin") return `Yana ${segment.value} ta spin oldingiz`;
  return `Tabriklaymiz! ${prizeLabel(segment)}`;
}

function Terms({ open, onClose, segments }: { open: boolean; onClose: () => void; segments: Wheel["segments"] }) {
  return (
    <Modal open={open} onClose={onClose} title="Shartlar va ehtimollar" size="sm">
      <table className="w-full">
        <thead><tr className="border-b border-line text-left text-small text-muted"><th className="pb-2 font-medium">Sovrin</th><th className="pb-2 text-right font-medium">Ehtimol</th></tr></thead>
        <tbody>
          {segments.map((segment) => (
            <tr key={segment.id} className="border-b border-line last:border-0"><td className="py-2.5">{prizeLabel(segment)}{segment.prize_type === "coin" && " coin"}</td><td className="num text-right font-semibold">{formatRate(segment.probability_bps)}</td></tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4 text-muted">Yangi usta bepul spin oladi, muddati cheklangan. Spin sotilmaydi, coin esa naqd pulga yechilmaydi. Natijani server tasodifiy tanlaydi.</p>
    </Modal>
  );
}

function Prize({ segment, spins, onSpin }: { segment: WheelSegment; spins: number; onSpin: () => void }) {
  return (
    <div className="animate-rise space-y-4">
      <p className="flex items-center justify-center gap-2.5 text-h2 font-bold">{segment.prize_type === "coin" && <CoinIcon size={30} />}{winText(segment)}</p>
      {segment.prize_type === "gift" && <p className="text-muted">Uni "Sovg'alarim" bo'limidan so'rang, operator tayyorlab beradi.</p>}
      {spins > 0
        ? <Button size="lg" block onClick={onSpin}>Yana aylantirish</Button>
        : segment.prize_type === "gift"
          ? <ButtonLink href="/kabinet/sovgalar" size="lg" block>Sovg'alarimga o'tish</ButtonLink>
          : <ButtonLink href="/kabinet/tarix" size="lg" block>Hamyonga o'tish</ButtonLink>}
    </div>
  );
}

/** Yutuq bilan birga o'sha paytdagi sektorlar ham saqlanadi: oxirgi sovrin tushsa, u ro'yxatdan yo'qoladi */
type Result = { segment: WheelSegment; index: number; segments: Wheel["segments"] };

function Game({ wheel }: { wheel: Wheel }) {
  const { segments, spins_available: spins, spins_expire_at: expires } = wheel;
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [terms, setTerms] = useState(false);
  const { data: me } = useMe();
  const queries = useQueryClient();
  const send = useIdempotent();
  const toast = useToast();

  async function spin() {
    setResult(null);
    setSpinning(true);
    try {
      const { segment } = await send((header) => unwrap(api.POST("/api/v1/usta/roulette/spin", { params: { header } })));
      const index = segments.findIndex(({ id }) => id === segment.id);
      if (index >= 0) {
        setRotation((from) => rotationFor(index, segments.length, from));
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        await new Promise((resolve) => setTimeout(resolve, reduced ? 100 : SPIN_MS + 150));
      }
      setResult({ segment, index, segments });
    } catch (error) {
      toast(errorText(error), "error");
    }
    setSpinning(false);
    // Balans va spin soni g'ildirak to'xtagandan keyin yangilanadi, yutuq oldindan bilinib qolmaydi
    await queries.invalidateQueries();
  }

  const shown = result?.segments ?? segments;
  if (shown.length === 0) return <EmptyState icon={LifeBuoy} title="Ruletka hali tayyor emas" text="Birozdan keyin qayta kirib ko'ring." />;

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-5 pt-2">
      <PrizeWheel segments={shown} rotation={rotation} winner={result?.index} className="w-full max-w-[25rem]" />
      <div className="w-full space-y-4 text-center" aria-live="polite">
        {result ? <Prize segment={result.segment} spins={spins} onSpin={spin} /> : (
          <>
            <p className="flex items-center justify-center gap-2.5 text-h3 font-medium">
              <Gift className="size-5.5 text-gold" aria-hidden />
              {spinning ? "Omad tilaymiz" : spins > 0 ? `${spins} ta bepul spin` : "Spin qolmagan"}
            </p>
            {spins > 0 && expires && !spinning && <p className="-mt-2 text-small text-muted"><span className="num">{formatDate(expires)}</span> gacha amal qiladi</p>}
            <Button size="lg" block onClick={spin} loading={spinning} disabled={spins < 1}>Aylantirish</Button>
            {spins < 1 && !spinning && me?.features.promocodes && <p className="text-muted">Yangi spin promokod orqali beriladi. <ButtonLink href="/kabinet/promokod" variant="ghost" size="sm">Promokod kiritish</ButtonLink></p>}
          </>
        )}
        <button type="button" onClick={() => setTerms(true)} className="min-h-11 text-gold-light underline underline-offset-4">Shartlar va ehtimollar</button>
      </div>
      <Terms open={terms} onClose={() => setTerms(false)} segments={shown} />
    </div>
  );
}

export function RouletteGame() {
  // Natija chiqquncha fonda yangilanib, yutuqni oldindan ko'rsatib qo'ymasin
  const wheel = $api.useQuery("get", "/api/v1/usta/roulette", undefined, { refetchOnWindowFocus: false });
  return (
    <>
      <UstaHeader title="Xush kelibsiz sovg'asi" back="/kabinet" />
      <QueryView query={wheel}>{(data) => <Game wheel={data} />}</QueryView>
    </>
  );
}
