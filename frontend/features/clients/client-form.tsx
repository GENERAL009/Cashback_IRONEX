"use client";

import { Phone, UserRound } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, PhoneInput, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { addClient } from "@/lib/demo/actions";
import { PRODUCTS } from "@/lib/domain/labels";
import type { ProductKey } from "@/lib/domain/types";
import { useAction } from "@/lib/use-action";
import { isPhone, PHONE_ERROR, useForm } from "@/lib/use-form";

export const PRODUCT_OPTIONS = Object.entries(PRODUCTS).map(([value, label]) => ({ value, label }));

const EMPTY = { name: "", phone: "", product: "" as ProductKey | "", note: "", consent: false };
type Values = typeof EMPTY;

function validate(values: Values) {
  const errors: Partial<Record<keyof Values, string>> = {};
  if (values.name.trim().length < 2) errors.name = "Mijoz ismini kiriting";
  if (!isPhone(values.phone)) errors.phone = PHONE_ERROR;
  if (!values.product) errors.product = "Mahsulotni tanlang";
  if (!values.consent) errors.consent = "Mijoz roziligini oling";
  return errors;
}

function ClientForm({ onDone }: { onDone: () => void }) {
  const { values, errors, set, handle } = useForm(EMPTY, validate);
  const { run, pending } = useAction();

  const submit = handle(async ({ name, phone, product, note }) => {
    const saved = await run(
      () => addClient({ name: name.trim(), phone, product: product as ProductKey, note: note.trim() }),
      "Mijoz ro'yxatga qo'shildi",
    );
    if (saved) onDone();
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Input label="Mijoz ismi" icon={UserRound} value={values.name} error={errors.name} onChange={(event) => set("name", event.target.value)} />
      <PhoneInput label="Telefon raqami" icon={Phone} value={values.phone} error={errors.phone} onChange={(phone) => set("phone", phone)} />
      <Select label="Nima kerak" placeholder="Tanlang" options={PRODUCT_OPTIONS} value={values.product} error={errors.product} onChange={(event) => set("product", event.target.value as ProductKey)} />
      <Textarea label="Izoh (ixtiyoriy)" value={values.note} maxLength={300} onChange={(event) => set("note", event.target.value)} />
      <Checkbox label="Mijoz raqamini berishga rozi" checked={values.consent} error={errors.consent} onChange={(event) => set("consent", event.target.checked)} />
      <Button type="submit" size="lg" block loading={pending}>Mijozni yozdirish</Button>
    </form>
  );
}

/** Tugma va u ochadigan forma birga: bosh sahifa va mijozlar sahifasida ishlatiladi */
export function NewClientButton({ label, className }: { label: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="lg" className={className} onClick={() => setOpen(true)}>{label}</Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Yangi mijoz">
        <ClientForm onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}
