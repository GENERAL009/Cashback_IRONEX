"use client";

import { KeyRound, LockKeyhole, Phone } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CODE_LENGTH, CodeInput } from "@/components/ui/code-input";
import { PasswordInput, PhoneInput } from "@/components/ui/field";
import { FormError } from "@/components/ui/form-message";
import { ApiError, api, unwrap } from "@/lib/api/client";
import { useSignIn } from "@/lib/api/session";
import { useAttempt } from "@/lib/use-attempt";
import { isPhone, PHONE_ERROR, useForm } from "@/lib/use-form";
import { useSignedInRedirect } from "./use-redirect";

const EMPTY = { phone: "", password: "", totp: "" };

/** Admin va operator parol bilan kiradi. Autentifikator ulangan bo'lsa, server ikkinchi kodni ham so'raydi. */
export function StaffLogin() {
  const [needsTotp, setNeedsTotp] = useState(false);
  const { values, errors, set, handle } = useForm(EMPTY, ({ phone, password, totp }) => ({
    ...(!isPhone(phone) && { phone: PHONE_ERROR }),
    ...(!password && { password: "Parolni kiriting" }),
    ...(needsTotp && totp.length < CODE_LENGTH && { totp: "Autentifikator ilovasidagi 6 xonali kodni kiriting" }),
  }));
  const { attempt, pending, failure } = useAttempt();
  const signIn = useSignIn();
  useSignedInRedirect();

  const submit = handle(({ phone, password, totp }) => attempt(async () => {
    try {
      signIn(await unwrap(api.POST("/api/v1/auth/login", { body: { phone, password, totp_code: totp || null } })));
    } catch (error) {
      if (!(error instanceof ApiError) || error.code !== "totp_required") throw error;
      setNeedsTotp(true);
    }
  }));

  return (
    <>
      <form onSubmit={submit} noValidate className="space-y-4">
        <PhoneInput label="Telefon raqam" icon={Phone} autoComplete="username" value={values.phone} error={errors.phone} onChange={(phone) => set("phone", phone)} />
        <PasswordInput label="Parol" icon={LockKeyhole} autoComplete="current-password" value={values.password} error={errors.password} onChange={(event) => set("password", event.target.value)} />
        {needsTotp && <CodeInput label="Autentifikator kodi" icon={KeyRound} autoFocus value={values.totp} error={errors.totp} onChange={(totp) => set("totp", totp)} />}
        {failure && <FormError>{failure.text}</FormError>}
        <Button type="submit" size="lg" block loading={pending}>Kirish</Button>
      </form>
      <p className="mt-6 border-t border-line pt-5 text-muted">Ustamisiz? <Link href="/kirish" className="font-semibold text-gold-light underline underline-offset-4">Kod bilan kiring</Link></p>
    </>
  );
}
