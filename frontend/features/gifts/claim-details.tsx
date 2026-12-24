"use client";

import { Check, Clock, Gift, MapPin } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { UstaHeader } from "@/components/layout/usta-header";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { cn } from "@/lib/cn";
import { ME_ID } from "@/lib/demo/data";
import { useDemo } from "@/lib/demo/store";
import { CLAIM_STATUS } from "@/lib/domain/labels";
import type { ClaimStatus, GiftClaim } from "@/lib/domain/types";
import { formatNumber } from "@/lib/format";
import { GiftImage } from "./gift-image";

const STEPS: ClaimStatus[] = ["requested", "approved", "ready", "delivered"];
const TITLES: Record<ClaimStatus, string> = {
  requested: "So'rovingiz yuborildi",
  approved: "Sovg'a tasdiqlandi",
  ready: "Sovg'angiz tayyor",
  delivered: "Sovg'a topshirildi",
  rejected: "So'rov rad etildi",
};
const HINTS: Record<ClaimStatus, string> = {
  requested: "Operator so'rovni ko'rib chiqadi.",
  approved: "Sovg'a ofisga kelgach, bu yerda olib ketish kodi chiqadi.",
  ready: "",
  delivered: "Xizmatlaringiz uchun rahmat.",
  rejected: "Sarflangan coin balansingizga qaytdi.",
};

function Steps({ status }: { status: ClaimStatus }) {
  const current = STEPS.indexOf(status);
  return (
    <ol className="flex">
      {STEPS.map((step, index) => {
        const done = index <= current;
        return (
          <li key={step} aria-current={index === current ? "step" : undefined} className="relative flex flex-1 flex-col items-center gap-2 text-center">
            {index > 0 && <span className={cn("absolute right-1/2 top-3.5 h-px w-full", done ? "bg-gold" : "bg-line-strong")} aria-hidden />}
            <span className={cn("z-[1] grid size-7 place-items-center rounded-full border", done ? "border-gold bg-gold text-on-gold" : "border-line-strong bg-black")}>
              {done && <Check className="size-4" aria-hidden />}
            </span>
            <span className={cn("text-[0.75rem] sm:text-small", done ? "text-ink" : "text-muted")}>{CLAIM_STATUS[step].text}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** QR ichida so'rov va kod bor: operator uni skanerlab, topshirishni tasdiqlaydi */
function PickupCode({ claim, code }: { claim: GiftClaim; code: string }) {
  return (
    <div className="relative z-[1] -mt-9 flex flex-col items-center">
      <div className="rounded-lg bg-ink p-3.5 shadow-pop">
        <QRCodeSVG value={`ironex:claim:${claim.id}:${code}`} size={176} level="M" bgColor="#f5f5f2" fgColor="#0b0a0c" title="Olib ketish kodi" />
      </div>
      <p className="num mt-4 text-[2.5rem] font-extrabold leading-none tracking-wide">{formatNumber(Number(code))}</p>
      <p className="mt-2 text-muted">Kodni operatorga ko'rsating</p>
    </div>
  );
}

export function ClaimDetails({ claimId }: { claimId: string }) {
  const claim = useDemo((state) => state.claims).find((item) => item.id === claimId && item.ustaId === ME_ID);
  const gift = useDemo((state) => state.gifts).find((item) => item.id === claim?.giftId);

  if (!claim) {
    return (
      <>
        <UstaHeader title="Sovg'a" back="/kabinet/sovgalar" />
        <EmptyState icon={Gift} title="So'rov topilmadi" action={<ButtonLink href="/kabinet/sovgalar" variant="secondary">Sovg'alarga qaytish</ButtonLink>} />
      </>
    );
  }
  const code = claim.status === "ready" ? claim.code : null;

  return (
    <>
      <UstaHeader title={TITLES[claim.status]} back="/kabinet/sovgalar" />
      <div className="mx-auto max-w-lg space-y-6">
        <div>
          {gift && <GiftImage src={gift.image} alt={gift.name} sizes="32rem" className="aspect-[16/9] rounded-lg border border-line" />}
          {code && <PickupCode claim={claim} code={code} />}
        </div>
        <div className="text-center">
          <h2 className="text-h3 font-semibold">{gift?.name ?? "Sovg'a"}</h2>
          {HINTS[claim.status] && <p className="mt-1 text-muted">{HINTS[claim.status]}</p>}
        </div>
        {claim.status !== "rejected" && (
          <>
            <div className="panel flex flex-wrap justify-center gap-x-8 gap-y-2 p-4">
              <span className="flex items-center gap-2"><MapPin className="size-4.5 text-gold" aria-hidden />IRONEX ofisi</span>
              <span className="num flex items-center gap-2"><Clock className="size-4.5 text-gold" aria-hidden />09:00–18:00</span>
            </div>
            <Steps status={claim.status} />
          </>
        )}
      </div>
    </>
  );
}
