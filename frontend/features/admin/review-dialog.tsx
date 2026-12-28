"use client";

import { useState } from "react";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Checkbox, Input, Select } from "@/components/ui/field";
import { api } from "@/lib/api/client";
import type { ApplicationDetail, RejectReason } from "@/lib/api/types";
import { optionsOf, REGION_OPTIONS, REJECT_REASON } from "@/lib/domain/labels";
import { formatPhone } from "@/lib/format";
import { useForm } from "@/lib/use-form";

export type Review = { application: ApplicationDetail; decision: "approve" | "reject" };
type Props = { application: ApplicationDetail; onClose: () => void; onDone: () => void };

const pathOf = ({ id }: ApplicationDetail) => ({ path: { application_id: id } });
const nameOf = ({ first_name, last_name }: ApplicationDetail) => `${first_name} ${last_name}`;

/** Qaror qilishdan oldin ariza shu xodimga biriktiriladi: ikki operator bitta ustaga qo'ng'iroq qilmaydi */
export async function claimApplication(application: ApplicationDetail) {
  if (application.status === "new") await api.POST("/api/v1/staff/applications/{application_id}/claim", { params: pathOf(application) });
}

const REASONS = optionsOf(REJECT_REASON);
const EMPTY = { reason: "" as RejectReason | "", comment: "" };

function validate({ reason, comment }: typeof EMPTY) {
  return {
    ...(!reason && { reason: "Sababni tanlang" }),
    ...(reason === "other" && comment.trim().length < 3 && { comment: "Sababni yozing" }),
  };
}

function RejectDialog({ application, onClose, onDone }: Props) {
  const { values, errors, set, check } = useForm(EMPTY, validate);
  return (
    <ConfirmationDialog
      open
      onClose={onClose}
      title="Arizani rad etasizmi?"
      description={`${nameOf(application)} sababni ariza sahifasida ko'radi va qayta ariza bera oladi. Izohni faqat xodimlar ko'radi.`}
      confirmLabel="Rad etish"
      danger
      success="Ariza rad etildi"
      isValid={check}
      onConfirm={async () => {
        await claimApplication(application);
        await api.POST("/api/v1/staff/applications/{application_id}/reject", {
          params: pathOf(application),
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

function ApproveDialog({ application, onClose, onDone }: Props) {
  const [confirmed, setConfirmed] = useState(application.phone_confirmed);
  // Forma hududni so'ramaydi: operator uni qo'ng'iroqda bilib oladi
  const { values, errors, set, check } = useForm({ region: application.region }, ({ region }) => (region ? {} : { region: "Viloyatni tanlang" }));
  const name = nameOf(application);
  return (
    <ConfirmationDialog
      open
      onClose={onClose}
      title="Arizani tasdiqlaysizmi?"
      description={`${name} uchun kabinet ochiladi. U telefon raqamiga keladigan kod bilan kiradi.`}
      confirmLabel="Tasdiqlash"
      success="Usta kabineti ochildi"
      isValid={check}
      onConfirm={async () => {
        await claimApplication(application);
        await api.POST("/api/v1/staff/applications/{application_id}/approve", { params: pathOf(application), body: { phone_confirmed: confirmed, region: values.region } });
        onDone();
      }}
    >
      <Select label="Qaysi viloyatda ishlaydi?" placeholder="Tanlang" options={REGION_OPTIONS} value={values.region} error={errors.region} onChange={(event) => set("region", event.target.value)} />
      <Checkbox
        label={<span className="text-ink">Qo'ng'iroq qildim, <span className="num">{formatPhone(application.phone)}</span> shu ustaning raqami</span>}
        checked={confirmed}
        onChange={(event) => setConfirmed(event.target.checked)}
      />
      {!confirmed && <p className="text-small">Belgilamasangiz ham tasdiqlash mumkin, lekin ro'yxatda "Raqam tasdiqlanmagan" bo'lib qoladi.</p>}
    </ConfirmationDialog>
  );
}

export function ReviewDialog({ review: { application, decision }, ...handlers }: Omit<Props, "application"> & { review: Review }) {
  return decision === "reject"
    ? <RejectDialog application={application} {...handlers} />
    : <ApproveDialog application={application} {...handlers} />;
}
