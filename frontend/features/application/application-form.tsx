"use client";

import { CircleCheck, Hammer, MapPin, Phone, Send, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Checkbox, Input, PhoneInput, Select } from "@/components/ui/field";
import { Honeypot } from "@/components/ui/honeypot";
import { api, unwrap } from "@/lib/api/client";
import { REGION_OPTIONS } from "@/lib/domain/labels";
import { useAction } from "@/lib/use-action";
import { isPhone, PHONE_ERROR, useForm } from "@/lib/use-form";
import { savePending } from "./pending";

const EMPTY = { firstName: "", lastName: "", phone: "", region: "", experience: "", consent: false, website: "" };
type Values = typeof EMPTY;
type Channel = "telegram" | "phone";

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

const submit = ({ firstName, lastName, phone, region, experience, consent, website }: Values, channel: Channel) =>
  unwrap(api.POST("/api/v1/public/applications", {
    body: { first_name: firstName.trim(), last_name: lastName.trim(), phone, region, experience_years: Number(experience), consent, channel, website },
  }));

export function ApplicationForm() {
  const { values, errors, set, handle } = useForm(EMPTY, validate);
  const { run, pending } = useAction();
  const [channel, setChannel] = useState<Channel | null>(null);
  const [sent, setSent] = useState(false);
  const router = useRouter();

  const viaTelegram = handle((data) => {
    setChannel("telegram");
    return run(async () => {
      const { status_token, telegram_url } = await submit(data, "telegram");
      savePending({ firstName: data.firstName.trim(), statusToken: status_token, telegramUrl: telegram_url, sentAt: new Date().toISOString() });
      router.push("/ariza/telegram");
    });
  });
  const viaPhone = handle(async (data) => {
    setChannel("phone");
    if (await run(() => submit(data, "phone"))) setSent(true);
  });
  const sending = (button: Channel) => pending && channel === button;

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
      <Honeypot value={values.website} onChange={(website) => set("website", website)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Ism" icon={UserRound} autoComplete="given-name" maxLength={100} value={values.firstName} error={errors.firstName} onChange={(event) => set("firstName", event.target.value)} />
        <Input label="Familiya" icon={UserRound} autoComplete="family-name" maxLength={100} value={values.lastName} error={errors.lastName} onChange={(event) => set("lastName", event.target.value)} />
      </div>
      <PhoneInput label="Telefon raqam" icon={Phone} value={values.phone} error={errors.phone} onChange={(phone) => set("phone", phone)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Viloyat" icon={MapPin} placeholder="Tanlang" options={REGION_OPTIONS} value={values.region} error={errors.region} onChange={(event) => set("region", event.target.value)} />
        <Input label="Tajriba (yil)" icon={Hammer} inputMode="numeric" value={values.experience} error={errors.experience} onChange={(event) => set("experience", event.target.value.replace(/\D/g, "").slice(0, 2))} />
      </div>
      <Checkbox label="Ma'lumotlarimni qayta ishlashga roziman" checked={values.consent} error={errors.consent} onChange={(event) => set("consent", event.target.checked)} />
      <div className="space-y-3 pt-1">
        <Button type="submit" size="lg" block disabled={pending} loading={sending("telegram")}>
          {!sending("telegram") && <Send className="size-4.5" aria-hidden />}Telegram orqali tasdiqlash
        </Button>
        <p className="text-center text-small text-muted">yoki</p>
        <Button size="lg" block variant="secondary" disabled={pending} loading={sending("phone")} onClick={() => viaPhone()}>
          {!sending("phone") && <Phone className="size-4.5" aria-hidden />}Telefon raqamimni qoldirish
        </Button>
        <p className="text-center text-small text-muted">Telefon qoldirsangiz, operator sizga qo'ng'iroq qiladi</p>
      </div>
    </form>
  );
}
