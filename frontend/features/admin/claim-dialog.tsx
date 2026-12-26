"use client";

import { useState } from "react";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Input, Select } from "@/components/ui/field";
import { ReasonDialog } from "@/components/ui/reason-dialog";
import { api } from "@/lib/api/client";
import type { StaffClaim } from "@/lib/api/types";
import { useForm } from "@/lib/use-form";
import { toOptions, useGifts } from "./lists";

export type ClaimAction = "approve" | "ready" | "deliver" | "reject" | "cancel";
type Props = { claim: StaffClaim; onClose: () => void };

const pathOf = ({ id }: StaffClaim) => ({ path: { claim_id: id } });
const REFUND = {
  shop: "Sarflangan coin ustaga, sovg'a omborga qaytadi.",
  level: "Sovg'a ustada ochiq qoladi, uni qayta so'rashi mumkin.",
  roulette: "Yutuq ustada qoladi, uni qayta so'rashi mumkin.",
};

/** Bosqich sovg'asi omborda tugagan bo'lsa, o'rniga boshqasini berish mumkin */
function ApproveDialog({ claim, onClose }: Props) {
  const missing = claim.source === "level" && claim.stock_available < 1;
  const gifts = useGifts();
  const [substitute, setSubstitute] = useState("");
  return (
    <ConfirmationDialog
      open
      onClose={onClose}
      title={`${claim.gift_name}: tasdiqlash`}
      description={<><strong className="text-ink">{claim.usta_name}</strong> sovg'asi tasdiqlangani haqida xabar oladi.</>}
      confirmLabel="Tasdiqlash"
      success="So'rov tasdiqlandi"
      onConfirm={() => api.POST("/api/v1/staff/gift-claims/{claim_id}/approve", { params: pathOf(claim), body: { substitute_gift_id: substitute || null } })}
    >
      {missing && (
        <Select
          label="Omborda tugagan, o'rniga"
          placeholder="Tanlang"
          options={toOptions(gifts.filter((gift) => gift.is_active && gift.available > 0))}
          value={substitute}
          onChange={(event) => setSubstitute(event.target.value)}
        />
      )}
    </ConfirmationDialog>
  );
}

function DeliverDialog({ claim, onClose }: Props) {
  const { values, errors, set, check } = useForm({ code: "" }, ({ code }) => (code.length < 6 ? { code: "6 ta raqamni kiriting" } : {}));
  return (
    <ConfirmationDialog
      open
      onClose={onClose}
      title={`${claim.gift_name}: topshirish`}
      description={<><strong className="text-ink">{claim.usta_name}</strong> dan 6 xonali kodni so'rang yoki QR kodini skanerlang.</>}
      confirmLabel="Topshirish"
      success="Sovg'a topshirildi"
      isValid={check}
      onConfirm={() => api.POST("/api/v1/staff/gift-claims/{claim_id}/deliver", { params: pathOf(claim), body: { code: values.code } })}
    >
      <Input
        label="Olib ketish kodi"
        inputMode="numeric"
        autoComplete="off"
        placeholder="000 000"
        className="num text-h2 font-bold tracking-widest text-ink"
        value={values.code.replace(/(\d{3})(?=\d)/, "$1 ")}
        error={errors.code}
        // Skaner "so'rov raqami:kod" ni yozadi, kod uning oxirida
        onChange={(event) => set("code", event.target.value.split(":").at(-1)!.replace(/\D/g, "").slice(0, 6))}
      />
    </ConfirmationDialog>
  );
}

export function ClaimDialog({ action, ...props }: Props & { action: ClaimAction }) {
  const { claim, onClose } = props;
  if (action === "approve") return <ApproveDialog {...props} />;
  if (action === "deliver") return <DeliverDialog {...props} />;
  if (action === "ready") {
    return (
      <ConfirmationDialog
        open
        onClose={onClose}
        title={`${claim.gift_name}: tayyor`}
        description={<>Sovg'a ofisda ekanini tasdiqlang. <strong className="text-ink">{claim.usta_name}</strong> kabinetida 6 xonali olib ketish kodi va QR ko'radi.</>}
        confirmLabel="Tayyor"
        success="Sovg'a tayyor deb belgilandi"
        onConfirm={() => api.POST("/api/v1/staff/gift-claims/{claim_id}/ready", { params: pathOf(claim) })}
      />
    );
  }
  const rejecting = action === "reject";
  return (
    <ReasonDialog
      onClose={onClose}
      title={rejecting ? "So'rov rad etilsinmi?" : "So'rov bekor qilinsinmi?"}
      description={<><strong className="text-ink">{claim.usta_name}</strong>, {claim.gift_name}. {REFUND[claim.source]}</>}
      confirmLabel={rejecting ? "Rad etish" : "Bekor qilish"}
      danger
      success={rejecting ? "So'rov rad etildi" : "So'rov bekor qilindi"}
      onConfirm={(reason) => rejecting
        ? api.POST("/api/v1/staff/gift-claims/{claim_id}/reject", { params: pathOf(claim), body: { reason } })
        : api.POST("/api/v1/staff/gift-claims/{claim_id}/cancel", { params: pathOf(claim), body: { reason } })}
    />
  );
}
