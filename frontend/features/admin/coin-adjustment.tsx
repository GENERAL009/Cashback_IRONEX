"use client";

import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Input, Select } from "@/components/ui/field";
import { NumberInput } from "@/components/ui/number-input";
import { api } from "@/lib/api/client";
import { useIdempotent } from "@/lib/api/idempotency";
import type { Usta } from "@/lib/api/types";
import { formatNumber } from "@/lib/format";
import { useForm } from "@/lib/use-form";

const DIRECTIONS = [{ value: "add", label: "Coin qo'shish" }, { value: "remove", label: "Coin yechish" }];
const EMPTY = { direction: "add", amount: null as number | null, reason: "" };

/** Xatoni to'g'rilash uchun qo'lda tuzatish. Yozuv o'chmaydi, sababi bilan tarixda qoladi. */
export function CoinAdjustmentDialog({ usta, onClose }: { usta: Usta; onClose: () => void }) {
  const { values, errors, set, check } = useForm(EMPTY, ({ direction, amount, reason }) => ({
    ...(!amount && { amount: "Miqdorni kiriting" }),
    ...(direction === "remove" && amount && amount > usta.coin_balance && { amount: `Balansda ${formatNumber(usta.coin_balance)} coin bor` }),
    ...(reason.trim().length < 3 && { reason: "Sababni yozing" }),
  }));
  const send = useIdempotent();
  const amount = (values.direction === "add" ? 1 : -1) * (values.amount ?? 0);

  return (
    <ConfirmationDialog
      open
      onClose={onClose}
      title="Coinni tuzatish"
      description={`${usta.first_name} ${usta.last_name}, balansi ${formatNumber(usta.coin_balance)} coin`}
      confirmLabel="Saqlash"
      success="Balans tuzatildi"
      isValid={check}
      onConfirm={() => send((header) => api.POST("/api/v1/staff/ustas/{usta_id}/coin-adjustments", {
        params: { header, path: { usta_id: usta.id } },
        body: { amount, reason: values.reason.trim() },
      }))}
    >
      <Select label="Amal" options={DIRECTIONS} value={values.direction} onChange={(event) => set("direction", event.target.value)} />
      <NumberInput label="Miqdor, coin" value={values.amount} error={errors.amount} onChange={(value) => set("amount", value)} />
      <Input label="Sabab" maxLength={255} value={values.reason} error={errors.reason} onChange={(event) => set("reason", event.target.value)} />
    </ConfirmationDialog>
  );
}
