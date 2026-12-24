"use client";

import { ArrowLeft, CheckCheck, LoaderCircle, UserRound } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useState } from "react";
import { RoofMark } from "@/components/brand/logo";
import { DemoNotice } from "@/components/layout/demo-notice";
import { Button, ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { type ApplicationInput, submitApplication } from "@/lib/demo/actions";
import { formatPhone } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { draft, useDraft } from "./draft";

/** Forma to'ldirilmasdan ochilganda ko'rsatiladigan namuna */
const SAMPLE: ApplicationInput = { firstName: "Jasur", lastName: "Karimov", phone: "+998901234567", region: "Toshkent viloyati", experience: 6 };

function Bubble({ mine, time, children }: { mine?: boolean; time: string; children: ReactNode }) {
  return (
    <div className={cn("w-fit max-w-[85%] animate-rise rounded-lg px-4 pb-2 pt-3", mine ? "ml-auto rounded-br-none bg-gold/20 ring-1 ring-gold/40" : "rounded-bl-none bg-surface")}>
      {children}
      <p className="mt-1 flex items-center justify-end gap-1 text-small text-muted">
        <span className="num">{time}</span>
        {mine && <CheckCheck className="size-3.5 text-gold" aria-label="O'qildi" />}
      </p>
    </div>
  );
}

export function TelegramChat() {
  const saved = useDraft();
  const [submitted, setSubmitted] = useState<ApplicationInput | null>(null);
  const { run, pending } = useAction();
  const applicant = submitted ?? saved ?? SAMPLE;
  const sent = submitted !== null;

  async function share() {
    if (await run(() => submitApplication(applicant, "telegram"))) {
      setSubmitted(applicant);
      draft.clear();
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col border-line sm:border-x">
      <DemoNotice />
      <header className="sticky top-0 z-10 flex h-16 items-center gap-3 border-b border-line bg-card px-2">
        <Link href="/ariza" aria-label="Orqaga" className="grid size-11 place-items-center rounded-md hover:bg-surface hover:text-gold"><ArrowLeft className="size-5.5" /></Link>
        <span className="grid size-10 place-items-center rounded-full border border-gold/50 bg-black"><RoofMark className="w-6" /></span>
        <div>
          <h1 className="font-semibold leading-5">IRONEX Cashback</h1>
          <p className="text-small text-muted">bot</p>
        </div>
      </header>
      <main className="flex flex-1 flex-col gap-3 bg-[radial-gradient(circle_at_1px_1px,var(--color-surface)_1px,transparent_0)] bg-[length:22px_22px] p-4" aria-live="polite">
        <p className="mx-auto rounded-sm bg-card px-3 py-1 text-small text-muted">Bot oynasining namunasi</p>
        <Bubble time="14:32">
          Assalomu alaykum, {applicant.firstName}! Arizangizni tasdiqlash uchun telefon raqamingizni yuboring.
        </Bubble>
        {!sent && <Button size="lg" loading={pending} onClick={share} className="max-w-[85%]">Raqamimni yuborish</Button>}
        {pending && <p className="flex items-center gap-2 text-small text-muted"><LoaderCircle className="size-4 animate-spin" aria-hidden />Raqam tekshirilmoqda</p>}
        {sent && (
          <>
            <Bubble mine time="14:33">
              <span className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-full bg-gold text-on-gold"><UserRound className="size-5" aria-hidden /></span>
                <span>
                  <span className="block font-semibold">{applicant.firstName}</span>
                  <span className="num text-small">{formatPhone(applicant.phone)}</span>
                </span>
              </span>
            </Bubble>
            <Bubble time="14:33">Rahmat! Arizangiz operatorga yuborildi.</Bubble>
          </>
        )}
      </main>
      {sent && (
        <footer className="border-t border-line bg-card p-4">
          <ButtonLink href="/" size="lg" block>Saytga qaytish</ButtonLink>
        </footer>
      )}
    </div>
  );
}
