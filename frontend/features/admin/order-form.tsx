"use client";

import { Button } from "@/components/ui/button";
import { Input, PhoneInput, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { NumberInput } from "@/components/ui/number-input";
import { PRODUCT_OPTIONS } from "@/features/clients/client-form";
import { createOrder } from "@/lib/demo/actions";
import { useDemo } from "@/lib/demo/store";
import { coinsFor, findLevel, rateFor } from "@/lib/domain/rules";
import type { ProductKey } from "@/lib/domain/types";
import { formatNumber, formatRate } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { isPhone, PHONE_ERROR, useForm } from "@/lib/use-form";

const EMPTY = { ustaId: "", clientName: "", clientPhone: "", product: "" as ProductKey | "", amount: null as number | null };
type Values = typeof EMPTY;

function validate(values: Values) {
  const errors: Partial<Record<keyof Values, string>> = {};
  if (!values.ustaId) errors.ustaId = "Ustani tanlang";
  if (values.clientName.trim().length < 2) errors.clientName = "Mijoz ismini kiriting";
  if (!isPhone(values.clientPhone)) errors.clientPhone = PHONE_ERROR;
  if (!values.product) errors.product = "Mahsulotni tanlang";
  if (!values.amount) errors.amount = "Summani kiriting";
  return errors;
}

export function OrderFormModal({ onClose }: { onClose: () => void }) {
  const ustas = useDemo((state) => state.ustas).filter((usta) => usta.status === "active");
  const levels = useDemo((state) => state.levels);
  const { values, errors, set, handle } = useForm(EMPTY, validate);
  const { run, pending } = useAction();

  const usta = ustas.find((item) => item.id === values.ustaId);
  const rate = usta && rateFor(findLevel(levels, usta.level), values.product || undefined);
  const samePhone = usta !== undefined && usta.phone === values.clientPhone;

  const submit = handle(async ({ ustaId, clientName, clientPhone, product, amount }) => {
    const saved = await run(
      () => createOrder({ ustaId, clientName: clientName.trim(), clientPhone, product: product as ProductKey, amount: amount! }),
      "Zakaz yaratildi",
    );
    if (saved) onClose();
  });

  return (
    <Modal open onClose={onClose} title="Yangi zakaz" footer={<><Button variant="ghost" onClick={onClose}>Bekor qilish</Button><Button loading={pending} onClick={() => submit()}>Yaratish</Button></>}>
      <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Select label="Usta" placeholder="Tanlang" options={ustas.map(({ id, name }) => ({ value: id, label: name }))} value={values.ustaId} error={errors.ustaId} onChange={(event) => set("ustaId", event.target.value)} />
        </div>
        <Input label="Mijoz ismi" value={values.clientName} error={errors.clientName} onChange={(event) => set("clientName", event.target.value)} />
        <PhoneInput
          label="Mijoz telefoni"
          value={values.clientPhone}
          error={errors.clientPhone}
          hint={samePhone ? "Usta bilan bir xil raqam: cashback admin tasdig'iga tushadi" : undefined}
          onChange={(phone) => set("clientPhone", phone)}
        />
        <Select label="Mahsulot" placeholder="Tanlang" options={PRODUCT_OPTIONS} value={values.product} error={errors.product} onChange={(event) => set("product", event.target.value as ProductKey)} />
        <NumberInput label="Summa, so'm" value={values.amount} error={errors.amount} onChange={(amount) => set("amount", amount)} />
        {rate !== undefined && values.amount !== null && (
          <p className="rounded-md border border-line bg-surface px-4 py-3 text-muted sm:col-span-2">
            Cashback <span className="num">{formatRate(rate)}</span>: <strong className="num text-gold-light">{formatNumber(coinsFor(values.amount, rate))}</strong> coin
          </p>
        )}
        <button type="submit" hidden aria-hidden />
      </form>
    </Modal>
  );
}
