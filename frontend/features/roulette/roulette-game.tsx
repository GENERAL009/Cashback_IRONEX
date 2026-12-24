"use client";

import { Gift } from "lucide-react";
import { useState } from "react";
import { CoinIcon } from "@/components/brand/coin";
import { UstaHeader } from "@/components/layout/usta-header";
import { Button, ButtonLink } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { creditSpin, spinRoulette } from "@/lib/demo/actions";
import { useDemo } from "@/lib/demo/store";
import type { RouletteSegment } from "@/lib/domain/types";
import { useAction } from "@/lib/use-action";
import { PrizeWheel, rotationFor, SPIN_MS } from "./prize-wheel";

function winText(segment: RouletteSegment) {
  if (segment.prize === "coin") return `Tabriklaymiz! ${segment.label} coin`;
  if (segment.prize === "spin") return "Yana 1 ta spin oldingiz";
  return "Tabriklaymiz! Asbob yutdingiz";
}

function Terms({ open, onClose, segments }: { open: boolean; onClose: () => void; segments: RouletteSegment[] }) {
  return (
    <Modal open={open} onClose={onClose} title="Shartlar va ehtimollar" size="sm">
      <table className="w-full">
        <thead><tr className="border-b border-line text-left text-small text-muted"><th className="pb-2 font-medium">Sovrin</th><th className="pb-2 text-right font-medium">Ehtimol</th></tr></thead>
        <tbody>
          {segments.map((segment) => (
            <tr key={segment.id} className="border-b border-line last:border-0"><td className="py-2.5">{segment.label}{segment.prize === "coin" && " coin"}</td><td className="num text-right font-semibold">{segment.probability}%</td></tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4 text-muted">Yangi usta bepul spin oladi, u 30 kun amal qiladi. Spin sotilmaydi, coin esa naqd pulga yechilmaydi. Natijani server tanlaydi, bu namunada esa brauzer tanlaydi.</p>
    </Modal>
  );
}

export function RouletteGame() {
  const { segments, active } = useDemo((state) => state.roulette);
  const spins = useDemo((state) => state.spins);
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [won, setWon] = useState<RouletteSegment | null>(null);
  const [terms, setTerms] = useState(false);
  const { run, pending } = useAction();
  const busy = pending || spinning;

  async function spin() {
    setWon(null);
    await run(async () => {
      const segment = await spinRoulette();
      setSpinning(true);
      setRotation((from) => rotationFor(segments.findIndex((item) => item.id === segment.id), segments.length, from));
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      setTimeout(() => {
        creditSpin(segment);
        setWon(segment);
        setSpinning(false);
      }, reduced ? 100 : SPIN_MS + 150);
    });
  }

  return (
    <>
      <UstaHeader title="Xush kelibsiz sovg'asi" back="/kabinet" />
      <div className="mx-auto flex max-w-md flex-col items-center gap-5 pt-2">
        <PrizeWheel segments={segments} rotation={rotation} winner={won?.id} className="w-full max-w-[25rem]" />
        <div className="w-full space-y-4 text-center" aria-live="polite">
          {won ? (
            <div className="animate-rise space-y-4">
              <p className="flex items-center justify-center gap-2.5 text-h2 font-bold">{won.prize === "coin" && <CoinIcon size={30} />}{winText(won)}</p>
              {won.prize === "gift" && <p className="text-muted">Operator siz bilan bog'lanib, asbobni ofisdan olishni kelishadi.</p>}
              {spins > 0
                ? <Button size="lg" block onClick={spin} loading={pending}>Yana aylantirish</Button>
                : <ButtonLink href="/kabinet/tarix" size="lg" block>Hamyonga o'tish</ButtonLink>}
            </div>
          ) : (
            <>
              <p className="flex items-center justify-center gap-2.5 text-h3 font-medium">
                <Gift className="size-5.5 text-gold" aria-hidden />
                {spinning ? "Omad tilaymiz" : active ? (spins > 0 ? `${spins} ta bepul spin` : "Spin qolmagan") : "Ruletka vaqtincha o'chirilgan"}
              </p>
              <Button size="lg" block onClick={spin} loading={busy} disabled={spins < 1 || !active}>Aylantirish</Button>
              {spins < 1 && !busy && <p className="text-muted">Yangi spin promokod orqali beriladi. <ButtonLink href="/kabinet/promokod" variant="ghost" size="sm">Promokod kiritish</ButtonLink></p>}
            </>
          )}
          <button type="button" onClick={() => setTerms(true)} className="min-h-11 text-gold-light underline underline-offset-4">Shartlar va ehtimollar</button>
        </div>
      </div>
      <Terms open={terms} onClose={() => setTerms(false)} segments={segments} />
    </>
  );
}
