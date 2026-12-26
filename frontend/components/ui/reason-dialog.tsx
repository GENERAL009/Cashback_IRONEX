"use client";

import { useForm } from "@/lib/use-form";
import { ConfirmationDialog, type ConfirmationProps } from "./confirmation-dialog";
import { Textarea } from "./field";

const validate = ({ reason }: { reason: string }) => (reason.trim().length < 3 ? { reason: "Sababni yozing" } : {});

/** Sababi majburiy amal: sabab amallar jurnaliga tushadi */
export function ReasonDialog({ onConfirm, children, ...dialog }: Omit<ConfirmationProps, "open" | "isValid" | "onConfirm"> & {
  onConfirm: (reason: string) => Promise<unknown>;
}) {
  const { values, errors, set, check } = useForm({ reason: "" }, validate);
  return (
    <ConfirmationDialog open {...dialog} isValid={check} onConfirm={() => onConfirm(values.reason.trim())}>
      {children}
      <Textarea label="Sabab" maxLength={255} value={values.reason} error={errors.reason} onChange={(event) => set("reason", event.target.value)} />
    </ConfirmationDialog>
  );
}
