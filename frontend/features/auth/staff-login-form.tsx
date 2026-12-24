"use client";

import { LockKeyhole, Phone } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, PhoneInput } from "@/components/ui/field";
import { useSession } from "@/lib/api/session";
import { isPhone, PHONE_ERROR, useForm } from "@/lib/use-form";

function validate(values: { phone: string; password: string }) {
  const errors: { phone?: string; password?: string } = {};
  if (!isPhone(values.phone)) errors.phone = PHONE_ERROR;
  if (!values.password) errors.password = "Parolni kiriting";
  return errors;
}

export function StaffLoginForm() {
  const { values, errors, set, handle } = useForm({ phone: "", password: "" }, validate);
  const { login } = useSession();
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const router = useRouter();

  const submit = handle(async ({ phone, password }) => {
    setPending(true);
    setFailure(await login(phone, password).then((error) => {
      if (!error) router.push("/admin");
      return error;
    }));
    setPending(false);
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <PhoneInput label="Telefon raqam" icon={Phone} value={values.phone} error={errors.phone} onChange={(phone) => set("phone", phone)} />
      <Input label="Parol" type="password" icon={LockKeyhole} autoComplete="current-password" value={values.password} error={errors.password} onChange={(event) => set("password", event.target.value)} />
      {failure && <p role="alert" className="rounded-md border border-error/45 bg-error/10 px-4 py-3 text-error">{failure}</p>}
      <Button type="submit" size="lg" block loading={pending}>Kirish</Button>
      <p className="text-muted">
        Ustalar uchun SMS yoki Telegram kodi bilan kirish keyingi bosqichda qo'shiladi. Hozircha{" "}
        <Link href="/kabinet" className="text-gold-light underline underline-offset-4">kabinet namunasini</Link> oching.
      </p>
    </form>
  );
}
