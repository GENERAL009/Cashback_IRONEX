"use client";

import { KeyRound, Phone } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CODE_LENGTH, CodeInput } from "@/components/ui/code-input";
import { PhoneInput } from "@/components/ui/field";
import { FormError } from "@/components/ui/form-error";
import { api, unwrap } from "@/lib/api/client";
import { useSignIn } from "@/lib/api/session";
import { formatPhone } from "@/lib/format";
import { useCountdown } from "@/lib/use-countdown";
import { isPhone, PHONE_ERROR, useForm } from "@/lib/use-form";
import { useAttempt } from "./use-attempt";

function CodeForm({ phone, resendIn, devCode, onBack }: { phone: string; resendIn: number; devCode: string | null; onBack: () => void }) {
  const { values, errors, set, handle } = useForm({ code: "" }, ({ code }): { code?: string } =>
    code.length < CODE_LENGTH ? { code: "6 xonali kodni kiriting" } : {});
  const { attempt, pending, failure } = useAttempt();
  const [hint, setHint] = useState(devCode);
  const [left, start] = useCountdown(resendIn);
  const signIn = useSignIn();

  const submit = handle(({ code }) => attempt(async () => {
    signIn(await unwrap(api.POST("/api/v1/auth/otp/verify", { body: { phone, code } })));
  }));
  const resend = () => attempt(async () => {
    const sent = await unwrap(api.POST("/api/v1/auth/otp/request", { body: { phone } }));
    start(sent.resend_in);
    setHint(sent.dev_code);
    set("code", "");
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <p className="text-muted">
        <span className="num text-ink">{formatPhone(phone)}</span> uchun kod yuborildi. U Telegramdagi IRONEX botiga keladi.{" "}
        <button type="button" onClick={onBack} className="text-gold-light underline underline-offset-4">Raqamni o'zgartirish</button>
      </p>
      <CodeInput label="Kirish kodi" icon={KeyRound} autoFocus value={values.code} error={errors.code} onChange={(code) => set("code", code)} />
      {hint && <p className="rounded-md border border-gold/45 bg-gold/8 px-4 py-3">Sinov rejimi. Kod: <strong className="num text-gold-light">{hint}</strong></p>}
      {failure && <FormError>{failure.text}</FormError>}
      <Button type="submit" size="lg" block loading={pending}>Kirish</Button>
      <Button variant="ghost" block disabled={left > 0 || pending} onClick={resend}>
        {left > 0 ? <>Kodni qayta yuborish: <span className="num">{left}</span> soniya</> : "Kodni qayta yuborish"}
      </Button>
    </form>
  );
}

/** Telefon raqam va 6 xonali kod bilan kirish */
export function CodeLogin() {
  const { values, errors, set, handle } = useForm({ phone: "" }, ({ phone }): { phone?: string } => (isPhone(phone) ? {} : { phone: PHONE_ERROR }));
  const { attempt, pending, failure } = useAttempt();
  const [sent, setSent] = useState<{ resendIn: number; devCode: string | null } | null>(null);

  const submit = handle(({ phone }) => attempt(async () => {
    const { resend_in, dev_code } = await unwrap(api.POST("/api/v1/auth/otp/request", { body: { phone } }));
    setSent({ resendIn: resend_in, devCode: dev_code });
  }));

  if (sent) return <CodeForm phone={values.phone} {...sent} onBack={() => setSent(null)} />;
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <PhoneInput label="Telefon raqam" icon={Phone} value={values.phone} error={errors.phone} onChange={(phone) => set("phone", phone)} />
      {failure && <FormError>{failure.text}</FormError>}
      <Button type="submit" size="lg" block loading={pending}>Kod olish</Button>
    </form>
  );
}
