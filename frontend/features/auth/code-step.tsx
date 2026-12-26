"use client";

import { MessageSquareText, Send } from "lucide-react";
import Link from "next/link";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { FormError, FormNotice } from "@/components/ui/form-message";
import { forgetApplication } from "@/features/application/saved";
import { api, unwrap } from "@/lib/api/client";
import { $api } from "@/lib/api/query";
import { useSignIn } from "@/lib/api/session";
import type { LoginCode, SmsStatus } from "@/lib/api/types";
import { formatPhone } from "@/lib/format";
import { type Failure, useAttempt } from "@/lib/use-attempt";
import { useCountdown } from "@/lib/use-countdown";
import { useForm } from "@/lib/use-form";

const CHECK_EVERY_MS = 3000;
/** 2 harf va 3 raqam. O va I yo'q: ular 0 va 1 ga o'xshaydi */
const CODE = /^[A-HJ-NP-Z]{2}\d{3}$/;
const LINK = "font-semibold text-gold-light underline underline-offset-4";

const SMS_TEXT: Record<SmsStatus, string> = {
  queued: "SMS yuborilmoqda.",
  processing: "SMS yuborilmoqda.",
  sent: "SMS yuborildi.",
  delivered: "SMS yetib bordi.",
  failed: "SMS yuborib bo'lmadi.",
  expired: "SMS yuborib bo'lmadi.",
};

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** Kod to'g'ri, lekin kabinet yo'q yoki boshqa yo'l bilan kiriladi */
function FailureNote({ code, text, attemptsLeft }: Failure) {
  if (code === "application_pending") return <FormNotice>{text}</FormNotice>;
  return (
    <FormError>
      {text}{attemptsLeft !== undefined && `. Yana ${attemptsLeft} ta urinish bor`}{" "}
      {(code === "not_registered" || code === "application_rejected") && <Link href="/ariza" className={LINK}>Ariza qoldirish</Link>}
      {code === "password_required" && <Link href="/kirish/xodim" className={LINK}>Xodimlar uchun kirish</Link>}
    </FormError>
  );
}

/** Asosiy yo'l SMS. U ketmasa darhol, kelmasa birozdan keyin kodni Telegram bot beradi. */
export function CodeStep({ phone, sent, resending, onResend, onBack }: {
  phone: string; sent: LoginCode; resending: boolean; onResend: () => void; onBack: () => void;
}) {
  const { values, errors, set, handle } = useForm({ code: "" }, ({ code }): { code?: string } =>
    CODE.test(code) ? {} : { code: "2 ta harf va 3 ta raqam, masalan AK482" });
  const { attempt, pending, failure } = useAttempt();
  const signIn = useSignIn();
  const resendLeft = useCountdown(sent.resend_in);
  const telegramLeft = useCountdown(sent.telegram_in);
  const { data: delivery } = $api.useQuery("get", "/api/v1/auth/otp/{request_id}", { params: { path: { request_id: sent.request_id } } }, { refetchInterval: CHECK_EVERY_MS });

  const status = delivery?.sms_status ?? sent.sms_status;
  const inTelegram = delivery?.telegram_sent ?? false;
  const smsFailed = status === "failed" || status === "expired";
  const offerTelegram = sent.telegram_url !== null && (smsFailed || inTelegram || telegramLeft === 0);

  const submit = handle(({ code }) => attempt(async () => {
    const user = await unwrap(api.POST("/api/v1/auth/otp/verify", { body: { request_id: sent.request_id, code } }));
    forgetApplication();
    signIn(user);
  }));

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <p className="text-muted">
        <span className="num text-ink">{formatPhone(phone)}</span>{" "}
        <button type="button" onClick={onBack} className={LINK}>Raqamni o'zgartirish</button>
      </p>
      <p role="status" className="font-medium">
        {inTelegram ? "Kod Telegramdagi botga yuborildi. SMS dagi eski kod endi ishlamaydi." : SMS_TEXT[status]}
      </p>
      <Input
        label="Kirish kodi" icon={MessageSquareText} autoFocus autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} placeholder="AK482"
        className="num text-h2 font-bold uppercase tracking-widest placeholder:font-normal"
        value={values.code} error={errors.code}
        onChange={(event) => set("code", event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5))}
      />
      {sent.dev_code && !inTelegram && <p className="rounded-md border border-gold/45 bg-gold/8 px-4 py-3">Sinov rejimi. Kod: <strong className="num text-gold-light">{sent.dev_code}</strong></p>}
      {failure && <FailureNote {...failure} />}
      <Button type="submit" size="lg" block loading={pending}>Kirish</Button>

      {offerTelegram && (
        <div className="space-y-2">
          <ButtonLink href={sent.telegram_url!} target="_blank" rel="noreferrer" variant="secondary" size="lg" block><Send className="size-4.5" aria-hidden />Kodni Telegramdan olish</ButtonLink>
          <p className="text-small text-muted">Bot kontaktingizni so'raydi va kodni yozadi. Uni shu sahifaga kiriting.</p>
        </div>
      )}
      {sent.telegram_url && !offerTelegram && (
        <p className="text-center text-small text-muted">SMS kelmasa, <span className="num">{clock(telegramLeft)}</span> dan keyin kodni Telegramdan olasiz</p>
      )}
      <Button variant="ghost" block disabled={resendLeft > 0} loading={resending} onClick={onResend}>
        {resendLeft > 0 ? <>SMS ni qayta yuborish: <span className="num">{clock(resendLeft)}</span></> : "SMS ni qayta yuborish"}
      </Button>
    </form>
  );
}
