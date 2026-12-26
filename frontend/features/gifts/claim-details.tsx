"use client";

import { Check, Clock, Gift, MapPin } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { UstaHeader } from "@/components/layout/usta-header";
import { ButtonLink } from "@/components/ui/button";
import { QueryView } from "@/components/ui/query-view";
import { EmptyState } from "@/components/ui/states";
import { hasStatus } from "@/lib/api/client";
import { $api } from "@/lib/api/query";
import type { Claim, ClaimStatus } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { CLAIM_STATUS } from "@/lib/domain/labels";
import { GiftImage } from "./gift-image";
import { RequestGift } from "./request-gift";

const CHECK_EVERY_MS = 20_000;
const STEPS: ClaimStatus[] = ["requested", "approved", "ready", "delivered"];
const TITLES: Record<ClaimStatus, string> = {
  unlocked: "Sovg'a ochildi",
  requested: "So'rovingiz yuborildi",
  approved: "Sovg'a tasdiqlandi",
  ready: "Sovg'angiz tayyor",
  delivered: "Sovg'a topshirildi",
  rejected: "So'rov rad etildi",
  cancelled: "So'rov bekor qilindi",
};
const REFUNDED = "Sarflangan coin balansingizga qaytdi.";

function hintOf({ status, reason, coin_spent }: Claim) {
  if (status === "unlocked") return reason ? `Avvalgi so'rov rad etildi: ${reason}` : "So'rov yuborsangiz, operator sovg'ani tayyorlab beradi.";
  if (status === "requested") return "Operator so'rovni ko'rib chiqadi.";
  if (status === "approved") return "Sovg'a ofisga kelgach, bu yerda olib ketish kodi chiqadi.";
  if (status === "delivered") return "Xizmatlaringiz uchun rahmat.";
  if (status === "rejected" || status === "cancelled") return [reason && `Sabab: ${reason}.`, coin_spent > 0 && REFUNDED].filter(Boolean).join(" ");
  return "";
}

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

/** QR mazmunini server beradi: operator uni skanerlab, topshirishni tasdiqlaydi */
function PickupCode({ code, qr }: { code: string; qr: string }) {
  return (
    <div className="relative z-[1] -mt-9 flex flex-col items-center">
      <div className="rounded-lg bg-ink p-3.5 shadow-pop">
        <QRCodeSVG value={qr} size={176} level="M" bgColor="#f5f5f2" fgColor="#0b0a0c" title="Olib ketish kodi" />
      </div>
      <p className="num mt-4 text-[2.5rem] font-extrabold leading-none tracking-wide">{code.slice(0, 3)}&nbsp;{code.slice(3)}</p>
      <p className="mt-2 text-muted">Kodni operatorga ko'rsating</p>
    </div>
  );
}

function ClaimView({ claim }: { claim: Claim }) {
  const hint = hintOf(claim);
  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <GiftImage src={claim.image_url} alt={claim.gift_name} eager className="aspect-[16/9] rounded-lg border border-line" />
        {claim.pickup_code && <PickupCode code={claim.pickup_code} qr={claim.qr_payload ?? claim.pickup_code} />}
      </div>
      <div className="text-center">
        <h2 className="text-h3 font-semibold">{claim.gift_name}</h2>
        {hint && <p className="mt-1 text-muted">{hint}</p>}
        {claim.status === "unlocked" && <RequestGift claim={claim} className="mt-4 min-w-40" />}
      </div>
      {STEPS.includes(claim.status) && (
        <>
          <div className="panel flex flex-wrap justify-center gap-x-8 gap-y-2 p-4">
            <span className="flex items-center gap-2"><MapPin className="size-4.5 shrink-0 text-gold" aria-hidden />{claim.pickup_address || "IRONEX ofisi"}</span>
            {claim.pickup_hours && <span className="num flex items-center gap-2"><Clock className="size-4.5 text-gold" aria-hidden />{claim.pickup_hours}</span>}
          </div>
          <Steps status={claim.status} />
        </>
      )}
    </div>
  );
}

const isOpen = (status?: ClaimStatus) => status === "requested" || status === "approved" || status === "ready";

export function ClaimDetails({ claimId }: { claimId: string }) {
  const query = $api.useQuery("get", "/api/v1/usta/gift-claims/{claim_id}", { params: { path: { claim_id: claimId } } }, {
    refetchInterval: ({ state }) => (isOpen(state.data?.status) ? CHECK_EVERY_MS : false),
  });
  // Buzilgan havolada server 422, begona so'rovda 404 qaytaradi
  const missing = hasStatus(query.error, 404, 422);
  return (
    <>
      <UstaHeader title={query.data ? TITLES[query.data.status] : "Sovg'a"} back="/kabinet/sovgalar" />
      {missing
        ? <EmptyState icon={Gift} title="So'rov topilmadi" action={<ButtonLink href="/kabinet/sovgalar" variant="secondary">Sovg'alarga qaytish</ButtonLink>} />
        : <QueryView query={query}>{(claim) => <ClaimView claim={claim} />}</QueryView>}
    </>
  );
}
