"use client";

import { Phone, UserRound } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, PhoneInput, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { api } from "@/lib/api/client";
import { $api } from "@/lib/api/query";
import { useAction } from "@/lib/use-action";
import { isPhone, PHONE_ERROR, useForm } from "@/lib/use-form";

const EMPTY = { name: "", phone: "", categoryId: "", note: "", consent: false };
type Values = typeof EMPTY;

function validate(values: Values) {
  const errors: Partial<Record<keyof Values, string>> = {};
  if (values.name.trim().length < 2) errors.name = "Mijoz ismini kiriting";
  if (!isPhone(values.phone)) errors.phone = PHONE_ERROR;
  if (!values.categoryId) errors.categoryId = "Mahsulotni tanlang";
  if (!values.consent) errors.consent = "Mijoz roziligini oling";
  return errors;
}

function ClientForm({ onDone }: { onDone: () => void }) {
  const { data: categories = [] } = $api.useQuery("get", "/api/v1/usta/categories");
  const { values, errors, set, handle } = useForm(EMPTY, validate);
  const { run, pending } = useAction();

  const submit = handle(async ({ name, phone, categoryId, note, consent }) => {
    const body = { client_name: name.trim(), client_phone: phone, category_id: categoryId, note: note.trim(), client_consent: consent };
    if (await run(() => api.POST("/api/v1/usta/leads", { body }), "Mijoz ro'yxatga qo'shildi")) onDone();
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Input label="Mijoz ismi" icon={UserRound} maxLength={200} value={values.name} error={errors.name} onChange={(event) => set("name", event.target.value)} />
      <PhoneInput label="Telefon raqami" icon={Phone} value={values.phone} error={errors.phone} onChange={(phone) => set("phone", phone)} />
      <Select label="Nima kerak" placeholder="Tanlang" options={categories.map(({ id, name }) => ({ value: id, label: name }))} value={values.categoryId} error={errors.categoryId} onChange={(event) => set("categoryId", event.target.value)} />
      <Textarea label="Izoh (ixtiyoriy)" value={values.note} maxLength={1000} onChange={(event) => set("note", event.target.value)} />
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
