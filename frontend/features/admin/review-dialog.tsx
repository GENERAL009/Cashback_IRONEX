"use client";

import { useState } from "react";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Select } from "@/components/ui/field";
import { ActionError, reviewApplication } from "@/lib/demo/actions";
import { REJECT_REASONS } from "@/lib/domain/labels";
import type { Application } from "@/lib/domain/types";

export type Review = { application: Application; status: "approved" | "rejected" };

export function ReviewDialog({ review, onClose }: { review: Review; onClose: () => void }) {
  const { application, status } = review;
  const [reason, setReason] = useState("");
  const [missing, setMissing] = useState(false);
  const name = `${application.firstName} ${application.lastName}`;
  const rejecting = status === "rejected";

  return (
    <ConfirmationDialog
      open
      onClose={onClose}
      title={rejecting ? "Arizani rad etasizmi?" : "Arizani tasdiqlaysizmi?"}
      description={rejecting ? `${name} rad javobi haqida xabar oladi va qayta ariza bera oladi.` : `${name} uchun kabinet, bo'sh hamyon va 1 ta bepul spin ochiladi.`}
      confirmLabel={rejecting ? "Rad etish" : "Tasdiqlash"}
      danger={rejecting}
      success={rejecting ? "Ariza rad etildi" : "Usta kabineti ochildi"}
      onConfirm={async () => {
        if (rejecting && !reason) {
          setMissing(true);
          throw new ActionError("Rad etish sababini tanlang");
        }
        await reviewApplication(application.id, status, reason || undefined);
      }}
    >
      {rejecting && (
        <Select
          label="Sabab"
          placeholder="Tanlang"
          options={REJECT_REASONS.map((value) => ({ value, label: value }))}
          value={reason}
          error={missing && !reason ? "Sababni tanlang" : undefined}
          onChange={(event) => setReason(event.target.value)}
        />
      )}
    </ConfirmationDialog>
  );
}
