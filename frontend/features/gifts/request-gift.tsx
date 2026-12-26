"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { api } from "@/lib/api/client";
import { useIdempotent } from "@/lib/api/idempotency";
import type { Claim } from "@/lib/api/types";

/** Bosqich yoki ruletkadan ochilgan sovg'a: usta "Olish" ni bosgach, so'rov operatorga boradi */
export function RequestGift({ claim, className }: { claim: Claim; className?: string }) {
  const [open, setOpen] = useState(false);
  const send = useIdempotent();
  return (
    <>
      <Button className={className} onClick={() => setOpen(true)}>Olish</Button>
      <ConfirmationDialog
        open={open}
        onClose={() => setOpen(false)}
        title={claim.gift_name}
        description="Sovg'a bepul. Operator tasdiqlab, tayyorlagach, olib ketish kodi shu yerda chiqadi."
        confirmLabel="Olish"
        success="So'rov yuborildi"
        onConfirm={() => send((header) => api.POST("/api/v1/usta/gift-claims/{claim_id}/request", { params: { header, path: { claim_id: claim.id } } }))}
      />
    </>
  );
}
