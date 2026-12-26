"use client";

import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Input, Select } from "@/components/ui/field";
import { api } from "@/lib/api/client";
import type { Application, RejectReason } from "@/lib/api/types";
import { optionsOf, REJECT_REASON } from "@/lib/domain/labels";
import { useForm } from "@/lib/use-form";

export type Review = { application: Application; decision: "approve" | "reject" };

/** Qaror qilishdan oldin ariza shu xodimga biriktiriladi: ikki operator bitta ustaga qo'ng'iroq qilmaydi */
export async function claimApplication({ id, status }: Application) {
  if (status === "new") await api.POST("/api/v1/staff/applications/{application_id}/claim", { params: { path: { application_id: id } } });
}

const REASONS = optionsOf(REJECT_REASON);
const EMPTY = { reason: "" as RejectReason | "", comment: "" };

function validate({ reason, comment }: typeof EMPTY) {
  return {
    ...(!reason && { reason: "Sababni tanlang" }),
    ...(reason === "other" && comment.trim().length < 3 && { comment: "Sababni yozing" }),
  };
}

function RejectDialog({ application, onClose, onDone }: { application: Application; onClose: () => void; onDone: () => void }) {
  const { values, errors, set, check } = useForm(EMPTY, validate);
  return (
    <ConfirmationDialog
      open
      onClose={onClose}
      title="Arizani rad etasizmi?"
      description={`${application.first_name} ${application.last_name} rad javobi haqida xabar oladi va qayta ariza bera oladi.`}
      confirmLabel="Rad etish"
      danger
      success="Ariza rad etildi"
      isValid={check}
      onConfirm={async () => {
        await claimApplication(application);
        await api.POST("/api/v1/staff/applications/{application_id}/reject", {
          params: { path: { application_id: application.id } },
          body: { reason: values.reason as RejectReason, comment: values.comment.trim() },
        });
        onDone();
      }}
    >
      <Select label="Sabab" placeholder="Tanlang" options={REASONS} value={values.reason} error={errors.reason} onChange={(event) => set("reason", event.target.value as RejectReason)} />
      <Input label={values.reason === "other" ? "Izoh" : "Izoh (ixtiyoriy)"} maxLength={255} value={values.comment} error={errors.comment} onChange={(event) => set("comment", event.target.value)} />
    </ConfirmationDialog>
  );
}

export function ReviewDialog({ review: { application, decision }, onClose, onDone }: { review: Review; onClose: () => void; onDone: () => void }) {
  if (decision === "reject") return <RejectDialog application={application} onClose={onClose} onDone={onDone} />;
  return (
    <ConfirmationDialog
      open
      onClose={onClose}
      title="Arizani tasdiqlaysizmi?"
      description={`${application.first_name} ${application.last_name} uchun kabinet va bo'sh hamyon ochiladi, xush kelibsiz spini beriladi.`}
      confirmLabel="Tasdiqlash"
      success="Usta kabineti ochildi"
      onConfirm={async () => {
        await claimApplication(application);
        await api.POST("/api/v1/staff/applications/{application_id}/approve", { params: { path: { application_id: application.id } } });
        onDone();
      }}
    />
  );
}
