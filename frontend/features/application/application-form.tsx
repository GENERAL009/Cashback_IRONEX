"use client";

import { CircleCheck, Hammer, MapPin, Phone, Send, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Checkbox, Input, PhoneInput, Select } from "@/components/ui/field";
import { type ApplicationInput, submitApplication } from "@/lib/demo/actions";
import { REGIONS } from "@/lib/domain/labels";
import { useAction } from "@/lib/use-action";
import { isPhone, PHONE_ERROR, useForm } from "@/lib/use-form";
import { draft } from "./draft";

const EMPTY = { firstName: "", lastName: "", phone: "", region: "", experience: "", consent: false };
type Values = typeof EMPTY;

function validate(values: Values) {
  const errors: Partial<Record<keyof Values, string>> = {};
  if (values.firstName.trim().length < 2) errors.firstName = "Ismingizni kiriting";
  if (values.lastName.trim().length < 2) errors.lastName = "Familiyangizni kiriting";
  if (!isPhone(values.phone)) errors.phone = PHONE_ERROR;
  if (!values.region) errors.region = "Viloyatni tanlang";
  if (values.experience === "" || Number(values.experience) > 60) errors.experience = "Tajribani yilda kiriting, 0 dan 60 gacha";
  if (!values.consent) errors.consent = "Davom etish uchun rozilik kerak";
  return errors;
}

const toInput = (values: Values): ApplicationInput => ({
  firstName: values.firstName.trim(),
  lastName: values.lastName.trim(),
  phone: values.phone,
  region: values.region,
  experience: Number(values.experience),
});

export function ApplicationForm() {
  const { values, errors, set, handle } = useForm(EMPTY, validate);
  const { run, pending } = useAction();
  const [sent, setSent] = useState(false);
  const router = useRouter();

  const viaTelegram = handle((data) => {
    draft.save(toInput(data));
    router.push("/ariza/telegram");
  });
  const viaPhone = handle(async (data) => {
    if (await run(() => submitApplication(toInput(data), "phone"))) setSent(true);
  });

  if (sent) {
    return (
      <div className="panel p-6" role="status">
        <CircleCheck className="size-10 text-success" aria-hidden />
        <h2 className="mt-4 text-h2 font-bold">Arizangiz qabul qilindi</h2>
        <p className="mt-2 text-muted">Operator ish vaqtida sizga qo'ng'iroq qiladi. Telefoningiz yoniq bo'lsin.</p>
        <ButtonLink href="/" variant="secondary" className="mt-6">Bosh sahifaga</ButtonLink>
      </div>
    );
  }

  return (
    <form onSubmit={viaTelegram} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Ism" icon={UserRound} autoComplete="given-name" value={values.firstName} error={errors.firstName} onChange={(event) => set("firstName", event.target.value)} />
        <Input label="Familiya" icon={UserRound} autoComplete="family-name" value={values.lastName} error={errors.lastName} onChange={(event) => set("lastName", event.target.value)} />
      </div>
      <PhoneInput label="Telefon raqam" icon={Phone} value={values.phone} error={errors.phone} onChange={(phone) => set("phone", phone)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Viloyat" icon={MapPin} placeholder="Tanlang" options={REGIONS.map((region) => ({ value: region, label: region }))} value={values.region} error={errors.region} onChange={(event) => set("region", event.target.value)} />
        <Input label="Tajriba (yil)" icon={Hammer} inputMode="numeric" value={values.experience} error={errors.experience} onChange={(event) => set("experience", event.target.value.replace(/\D/g, "").slice(0, 2))} />
      </div>
      <Checkbox label="Ma'lumotlarimni qayta ishlashga roziman" checked={values.consent} error={errors.consent} onChange={(event) => set("consent", event.target.checked)} />
      <div className="space-y-3 pt-1">
        <Button type="submit" size="lg" block disabled={pending}><Send className="size-4.5" aria-hidden />Telegram orqali tasdiqlash</Button>
        <p className="text-center text-small text-muted">yoki</p>
        <Button size="lg" block variant="secondary" loading={pending} onClick={() => viaPhone()}>
          {!pending && <Phone className="size-4.5" aria-hidden />}Telefon raqamimni qoldirish
        </Button>
        <p className="text-center text-small text-muted">Telefon qoldirsangiz, operator sizga qo'ng'iroq qiladi</p>
      </div>
    </form>
  );
}
