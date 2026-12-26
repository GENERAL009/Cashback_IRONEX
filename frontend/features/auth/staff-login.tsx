"use client";

import { KeyRound, LockKeyhole, Phone } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CODE_LENGTH, CodeInput } from "@/components/ui/code-input";
import { Input, PhoneInput } from "@/components/ui/field";
import { FormError } from "@/components/ui/form-error";
import { ApiError, api, unwrap } from "@/lib/api/client";
import { useSignIn } from "@/lib/api/session";
import { isPhone, PHONE_ERROR, useForm } from "@/lib/use-form";
import { useAttempt } from "./use-attempt";

const EMPTY = { phone: "", password: "", totp: "" };

export function StaffLogin() {
  // Autentifikator ulangan xodimdan server ikkinchi kodni so'raydi
  const [needsTotp, setNeedsTotp] = useState(false);
  const { values, errors, set, handle } = useForm(EMPTY, ({ phone, password, totp }) => ({
    ...(!isPhone(phone) && { phone: PHONE_ERROR }),
    ...(!password && { password: "Parolni kiriting" }),
    ...(needsTotp && totp.length < CODE_LENGTH && { totp: "Autentifikator ilovasidagi 6 xonali kodni kiriting" }),
  }));
  const { attempt, pending, failure } = useAttempt();
  const signIn = useSignIn();

  const submit = handle(({ phone, password, totp }) => attempt(async () => {
    try {
      signIn(await unwrap(api.POST("/api/v1/auth/staff/login", { body: { phone, password, totp_code: totp || null } })));
    } catch (error) {
      if (!(error instanceof ApiError) || error.code !== "totp_required") throw error;
      setNeedsTotp(true);
    }
  }));

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <PhoneInput label="Telefon raqam" icon={Phone} value={values.phone} error={errors.phone} onChange={(phone) => set("phone", phone)} />
      <Input label="Parol" type="password" icon={LockKeyhole} autoComplete="current-password" value={values.password} error={errors.password} onChange={(event) => set("password", event.target.value)} />
      {needsTotp && <CodeInput label="Autentifikator kodi" icon={KeyRound} autoFocus value={values.totp} error={errors.totp} onChange={(totp) => set("totp", totp)} />}
      {failure && <FormError>{failure.text}</FormError>}
      <Button type="submit" size="lg" block loading={pending}>Kirish</Button>
    </form>
  );
}
