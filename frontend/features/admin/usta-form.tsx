"use client";

import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { RateInput } from "@/components/ui/number-input";
import { api } from "@/lib/api/client";
import type { Usta } from "@/lib/api/types";
import { REGION_OPTIONS } from "@/lib/domain/labels";
import { useAction } from "@/lib/use-action";
import { useForm } from "@/lib/use-form";

type Values = Pick<Usta, "first_name" | "last_name" | "region" | "district" | "personal_rate_bps">;

function validate({ first_name, last_name }: Values) {
  return {
    ...(!first_name.trim() && { first_name: "Ismni kiriting" }),
    ...(!last_name.trim() && { last_name: "Familiyani kiriting" }),
  };
}

/** Telefon o'zgarmaydi: u ustaning kirish raqami */
export function UstaFormModal({ usta, onClose }: { usta: Usta; onClose: () => void }) {
  const { values, errors, set, handle } = useForm<Values>(usta, validate);
  const { run, pending } = useAction();

  const submit = handle(async ({ first_name, last_name, region, district, personal_rate_bps }) => {
    const body = {
      first_name: first_name.trim(), last_name: last_name.trim(), region, personal_rate_bps,
      ...(district.trim() && { district: district.trim() }),
    };
    if (await run(() => api.PATCH("/api/v1/staff/ustas/{usta_id}", { params: { path: { usta_id: usta.id } }, body }), "Usta ma'lumotlari saqlandi")) onClose();
  });

  return (
    <Modal open onClose={onClose} title="Ustani tahrirlash" footer={<><Button variant="ghost" onClick={onClose}>Bekor qilish</Button><Button loading={pending} onClick={() => submit()}>Saqlash</Button></>}>
      <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <Input label="Ism" maxLength={100} value={values.first_name} error={errors.first_name} onChange={(event) => set("first_name", event.target.value)} />
        <Input label="Familiya" maxLength={100} value={values.last_name} error={errors.last_name} onChange={(event) => set("last_name", event.target.value)} />
        <Select label="Viloyat" options={REGION_OPTIONS} value={values.region} onChange={(event) => set("region", event.target.value)} />
        <Input label="Tuman yoki shahar" maxLength={100} value={values.district} onChange={(event) => set("district", event.target.value)} />
        <RateInput label="Shaxsiy foiz (ixtiyoriy)" value={values.personal_rate_bps} onChange={(rate) => set("personal_rate_bps", rate)} hint="Bosqich va mahsulot foizi o'rniga ishlaydi" />
        <button type="submit" hidden aria-hidden />
      </form>
    </Modal>
  );
}
