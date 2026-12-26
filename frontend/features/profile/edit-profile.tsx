"use client";

import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { api } from "@/lib/api/client";
import type { UstaMe } from "@/lib/api/types";
import { REGION_OPTIONS } from "@/lib/domain/labels";
import { useAction } from "@/lib/use-action";
import { useForm } from "@/lib/use-form";

export function EditProfile({ me, onDone }: { me: UstaMe; onDone: () => void }) {
  const { values, errors, set, handle } = useForm(
    { region: me.region, district: me.district, experience: String(me.experience_years) },
    ({ experience }): { experience?: string } => (experience === "" || Number(experience) > 60 ? { experience: "0 dan 60 gacha" } : {}),
  );
  const { run, pending } = useAction();
  const submit = handle(async ({ region, district, experience }) => {
    const body = { region, experience_years: Number(experience), ...(district.trim() && { district: district.trim() }) };
    if (await run(() => api.PATCH("/api/v1/usta/me", { body }), "Ma'lumotlar saqlandi")) onDone();
  });
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Select label="Viloyat" options={REGION_OPTIONS} value={values.region} onChange={(event) => set("region", event.target.value)} />
      <Input label="Tuman yoki shahar" maxLength={100} value={values.district} onChange={(event) => set("district", event.target.value)} />
      <Input label="Tajriba (yil)" inputMode="numeric" value={values.experience} error={errors.experience} onChange={(event) => set("experience", event.target.value.replace(/\D/g, "").slice(0, 2))} />
      <p className="text-small text-muted">Sovg'a ism va telefon bo'yicha topshiriladi, shuning uchun ularni faqat operator o'zgartiradi.</p>
      <Button type="submit" size="lg" block loading={pending}>Saqlash</Button>
    </form>
  );
}
