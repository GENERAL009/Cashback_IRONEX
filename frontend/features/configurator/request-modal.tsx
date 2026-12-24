"use client";

import { CircleCheck, Phone, UserRound } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, PhoneInput } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/states";
import { addClient } from "@/lib/demo/actions";
import { formatNumber } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { isPhone, PHONE_ERROR, useForm } from "@/lib/use-form";
import { estimate, type HouseConfig, PARTS, type PartKey, PROFILES } from "./catalog";

function validate({ name, phone }: { name: string; phone: string }) {
  return {
    ...(name.trim().length < 2 && { name: "Ismingizni kiriting" }),
    ...(!isPhone(phone) && { phone: PHONE_ERROR }),
  };
}

/** Operator mijoz kartasida ko'radigan izoh */
function describe(config: HouseConfig) {
  const parts = (Object.keys(PARTS) as PartKey[])
    .filter((key) => config[key].included)
    .map((key) => `${PARTS[key]}: ${PROFILES[config[key].profile].name}, ${config[key].ral}, ${config[key].area ?? 0} m²`);
  return `${parts.join(". ")}. Taxminan ${formatNumber(estimate(config))} so'm`;
}

export function RequestModal({ config, onClose }: { config: HouseConfig; onClose: () => void }) {
  const { values, errors, set, handle } = useForm({ name: "", phone: "" }, validate);
  const { run, pending } = useAction();
  const [sent, setSent] = useState(false);

  const submit = handle(async ({ name, phone }) => {
    const input = { name: name.trim(), phone, product: "profnastil" as const, note: describe(config) };
    if (await run(() => addClient(input, "configurator_3d"))) setSent(true);
  });

  return (
    <Modal open onClose={onClose} title="Zakaz qoldirish" size="sm">
      {sent ? (
        <EmptyState icon={CircleCheck} title="So'rovingiz qabul qilindi" text="Operator qo'ng'iroq qilib, o'lcham va aniq narxni kelishadi." action={<Button onClick={onClose}>Yopish</Button>} />
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <p className="rounded-md border border-line bg-surface px-4 py-3 text-muted">{describe(config)}</p>
          <Input label="Ismingiz" icon={UserRound} value={values.name} error={errors.name} onChange={(event) => set("name", event.target.value)} />
          <PhoneInput label="Telefon raqamingiz" icon={Phone} value={values.phone} error={errors.phone} onChange={(phone) => set("phone", phone)} />
          <Button type="submit" size="lg" block loading={pending}>Yuborish</Button>
        </form>
      )}
    </Modal>
  );
}
