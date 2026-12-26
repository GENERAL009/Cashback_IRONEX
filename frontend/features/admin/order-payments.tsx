"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { NumberInput } from "@/components/ui/number-input";
import { StatusBadge } from "@/components/ui/status-badge";
import { api } from "@/lib/api/client";
import { useIdempotent } from "@/lib/api/idempotency";
import type { OrderDetail, PaymentMethod } from "@/lib/api/types";
import { optionsOf, PAYMENT_METHOD, PAYMENT_STATUS } from "@/lib/domain/labels";
import { formatDate, formatNumber } from "@/lib/format";
import { useAction } from "@/lib/use-action";

const METHODS = optionsOf(PAYMENT_METHOD);

/** Qolgan summa oldindan yozilgan: ko'pincha mijoz hammasini birdan to'laydi */
function PaymentForm({ orderId, left }: { orderId: string; left: number }) {
  const [amount, setAmount] = useState<number | null>(left);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const { run, pending } = useAction();
  const send = useIdempotent();
  const tooMuch = amount !== null && amount > left;

  return (
    <form
      noValidate
      className="mt-3 grid items-start gap-3 sm:grid-cols-[1fr_9rem_auto]"
      onSubmit={(event) => {
        event.preventDefault();
        run(() => send((header) => api.POST("/api/v1/staff/orders/{order_id}/payments", { params: { header, path: { order_id: orderId } }, body: { amount: amount!, method } })), "To'lov qo'shildi");
      }}
    >
      <NumberInput label="To'lov summasi, so'm" value={amount} error={tooMuch ? `Qolgani ${formatNumber(left)} so'm` : undefined} onChange={setAmount} />
      <Select label="Usuli" options={METHODS} value={method} onChange={(event) => setMethod(event.target.value as PaymentMethod)} />
      <Button type="submit" variant="secondary" className="min-h-12 sm:mt-6.5" disabled={!amount || tooMuch} loading={pending}>Qo'shish</Button>
    </form>
  );
}

export function OrderPayments({ order }: { order: OrderDetail }) {
  const left = order.total_amount - order.returned_amount - order.paid_amount;
  const open = order.status !== "cancelled" && order.status !== "returned" && left > 0;
  return (
    <section>
      <header className="flex items-center justify-between gap-3">
        <h3 className="font-semibold">To'lov</h3>
        <StatusBadge {...PAYMENT_STATUS[order.payment_status]} />
      </header>
      <p className="num mt-1 text-muted">To'langan: <strong className="text-ink">{formatNumber(order.paid_amount)}</strong> so'm{left > 0 && <>, qolgan: <strong className="text-ink">{formatNumber(left)}</strong> so'm</>}</p>
      {order.payments.length > 0 && (
        <ul className="mt-2 divide-y divide-line">
          {order.payments.map((payment) => (
            <li key={payment.id} className="num flex min-h-10 items-center justify-between gap-3">
              <span className="text-muted">{formatDate(payment.paid_at)}, {PAYMENT_METHOD[payment.method as PaymentMethod].toLowerCase()}</span>
              <span>{formatNumber(payment.amount)} so'm</span>
            </li>
          ))}
        </ul>
      )}
      {/* Har to'lovdan keyin forma yangi qoldiq bilan boshlanadi */}
      {open && <PaymentForm key={left} orderId={order.id} left={left} />}
    </section>
  );
}
