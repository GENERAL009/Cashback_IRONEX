"use client";

import { CircleCheck, Phone, UserRound } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, PhoneInput } from "@/components/ui/field";
import { Honeypot } from "@/components/ui/honeypot";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/states";
import { api } from "@/lib/api/client";
import { formatDecimal, formatNumber } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { isPhone, PHONE_ERROR, useForm } from "@/lib/use-form";
import type { Plan } from "./plan/plan";
import { type Estimate, type Model, type Settings, sheetsOf } from "./project";
import { describeLead, describeRoof, toContext } from "./summary";

const EMPTY = { name: "", phone: "", consent: false, website: "" };

function validate({ name, phone, consent }: typeof EMPTY) {
  return {
    ...(name.trim().length < 2 && { name: "Ismingizni kiriting" }),
    ...(!isPhone(phone) && { phone: PHONE_ERROR }),
    ...(!consent && { consent: "Davom etish uchun rozilik kerak" }),
  };
}

type Props = { plan: Plan; model: Model; settings: Settings; estimate: Estimate; onClose: () => void };

export function RequestModal({ plan, model, settings, estimate, onClose }: Props) {
  const { values, errors, set, handle } = useForm(EMPTY, validate);
  const { run, pending } = useAction();
  const [sent, setSent] = useState(false);

  const submit = handle(async ({ name, phone, consent, website }) => {
    const body = {
      client_name: name.trim(), client_phone: phone, consent, website,
      note: describeLead(plan, model, settings, estimate), context: toContext(plan, settings, estimate),
    };
    if (await run(() => api.POST("/api/v1/public/leads", { body }))) setSent(true);
  });

  return (
    <Modal open onClose={onClose} title="Zakaz qoldirish" size="sm">
      {sent ? (
        <EmptyState icon={CircleCheck} title="So'rovingiz qabul qilindi" text="Operator qo'ng'iroq qilib, o'lcham va aniq narxni kelishadi." action={<Button onClick={onClose}>Yopish</Button>} />
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <div className="rounded-md border border-line bg-surface px-4 py-3">
            <p className="text-muted">{describeRoof(plan, model, settings)}</p>
            <p className="mt-1.5 flex flex-wrap justify-between gap-x-4 font-semibold">
              <span>{sheetsOf(model.panels.roof).length} ta list, {formatDecimal(model.roof.area, 1)} m²</span>
              <span className="num text-gold-light">{formatNumber(estimate.total)} so'm</span>
            </p>
          </div>
          <Input label="Ismingiz" icon={UserRound} value={values.name} error={errors.name} onChange={(event) => set("name", event.target.value)} />
          <PhoneInput label="Telefon raqamingiz" icon={Phone} value={values.phone} error={errors.phone} onChange={(phone) => set("phone", phone)} />
          <Checkbox label="Ma'lumotlarimni qayta ishlashga roziman" checked={values.consent} error={errors.consent} onChange={(event) => set("consent", event.target.checked)} />
          <Honeypot value={values.website} onChange={(website) => set("website", website)} />
          <Button type="submit" size="lg" block loading={pending}>Yuborish</Button>
        </form>
      )}
    </Modal>
  );
}
