"use client";

import { Phone } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { PhoneInput } from "@/components/ui/field";
import { FormError } from "@/components/ui/form-message";
import { api, unwrap } from "@/lib/api/client";
import type { LoginCode } from "@/lib/api/types";
import { type Failure, useAttempt } from "@/lib/use-attempt";
import { isPhone, PHONE_ERROR, useForm } from "@/lib/use-form";
import { CodeStep } from "./code-step";
import { useSignedInRedirect } from "./use-redirect";

const LINK = "font-semibold text-gold-light underline underline-offset-4";

const waitText = (seconds: number) => (seconds < 60 ? `${seconds} soniyadan` : `${Math.ceil(seconds / 60)} daqiqadan`);
const sendError = ({ text, retryAfter }: Failure) => (retryAfter ? `Kodni ${waitText(retryAfter)} keyin qayta so'rash mumkin` : text);

/** Usta parolsiz kiradi: telefon raqamini yozadi va unga kelgan kodni kiritadi */
export function UstaLogin() {
  const { values, errors, set, handle } = useForm({ phone: "" }, ({ phone }): { phone?: string } => (isPhone(phone) ? {} : { phone: PHONE_ERROR }));
  const { attempt, pending, failure } = useAttempt();
  const [sent, setSent] = useState<LoginCode | null>(null);
  useSignedInRedirect();

  const send = () => attempt(async () => {
    setSent(await unwrap(api.POST("/api/v1/auth/otp/request", { body: { phone: values.phone } })));
  });

  return (
    <>
      {sent ? (
        <>
          <CodeStep key={sent.request_id} phone={values.phone} sent={sent} resending={pending} onResend={send} onBack={() => setSent(null)} />
          {failure && <div className="mt-4"><FormError>{sendError(failure)}</FormError></div>}
        </>
      ) : (
        <form onSubmit={handle(send)} noValidate className="space-y-4">
          <PhoneInput label="Telefon raqam" icon={Phone} autoComplete="tel-national" value={values.phone} error={errors.phone} onChange={(phone) => set("phone", phone)} />
          {failure && <FormError>{sendError(failure)}</FormError>}
          <Button type="submit" size="lg" block loading={pending}>Kod olish</Button>
          <p className="text-small text-muted">Shu raqamga SMS kod keladi.</p>
        </form>
      )}
      <div className="mt-6 space-y-2 border-t border-line pt-5 text-muted">
        <p>Hali usta emasmisiz? <Link href="/ariza" className={LINK}>Ariza qoldiring</Link></p>
        <p><Link href="/kirish/xodim" className={LINK}>Xodimlar uchun kirish</Link></p>
      </div>
    </>
  );
}
