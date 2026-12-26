"use client";

import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Input } from "@/components/ui/field";
import { NumberInput } from "@/components/ui/number-input";
import { api } from "@/lib/api/client";
import type { OrderDetail } from "@/lib/api/types";
import { formatNumber } from "@/lib/format";
import { useForm } from "@/lib/use-form";

/** Rad etilganidan boshqa barcha so'rovlar qatorning qolgan summasini kamaytiradi */
function remainingOf({ items, returns }: OrderDetail) {
  const used = new Map<string, number>();
  for (const { status, items: returned } of returns) {
    if (status === "rejected") continue;
    for (const { order_item_id, amount } of returned) used.set(order_item_id, (used.get(order_item_id) ?? 0) + amount);
  }
  return items.map(({ id, title, amount }) => ({ id, title, left: amount - (used.get(id) ?? 0) })).filter(({ left }) => left > 0);
}

export function ReturnDialog({ order, onClose }: { order: OrderDetail; onClose: () => void }) {
  const rows = remainingOf(order);
  const { values, errors, set, check } = useForm({ amounts: {} as Record<string, number | null>, reason: "" }, ({ amounts, reason }) => ({
    ...(!Object.values(amounts).some(Boolean) && { amounts: "Kamida bitta summani kiriting" }),
    ...(rows.some(({ id, left }) => (amounts[id] ?? 0) > left) && { amounts: "Summa qolganidan katta" }),
    ...(reason.trim().length < 3 && { reason: "Sababni yozing" }),
  }));
  return (
    <ConfirmationDialog
      open
      onClose={onClose}
      title={`${order.number}: qaytarish`}
      description="So'rovni admin tasdiqlaydi. Shundan keyin qaytgan summaga yozilgan coin va ball ustadan qaytarib olinadi."
      confirmLabel="So'rov yuborish"
      success="Qaytarish so'rovi yuborildi"
      isValid={check}
      onConfirm={() => api.POST("/api/v1/staff/orders/{order_id}/returns", {
        params: { path: { order_id: order.id } },
        body: {
          items: rows.flatMap(({ id }) => (values.amounts[id] ? [{ order_item_id: id, amount: values.amounts[id] }] : [])),
          reason: values.reason.trim(),
        },
      })}
    >
      {rows.map(({ id, title, left }, index) => (
        <NumberInput
          key={id}
          label={`${title}, so'm`}
          hint={`Ko'pi bilan ${formatNumber(left)}`}
          error={index === 0 ? errors.amounts : undefined}
          value={values.amounts[id] ?? null}
          onChange={(amount) => set("amounts", { ...values.amounts, [id]: amount })}
        />
      ))}
      <Input label="Sabab" maxLength={255} value={values.reason} error={errors.reason} onChange={(event) => set("reason", event.target.value)} />
    </ConfirmationDialog>
  );
}
