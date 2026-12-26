"use client";

import { ArrowLeft, FileText, LoaderCircle } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { RoofMark } from "@/components/brand/logo";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { $api } from "@/lib/api/query";
import type { ApplicationStatus } from "@/lib/api/types";
import { formatTime } from "@/lib/format";
import { type PendingApplication, usePending } from "./pending";

const CHECK_EVERY_MS = 3000;
const SENT = "Rahmat! Arizangiz operatorga yuborildi.";
/** Botda raqam yuborilgach chiqadigan javob */
const REPLY: Record<ApplicationStatus, string | null> = {
  awaiting_telegram: null,
  new: SENT,
  in_review: SENT,
  approved: "Tabriklaymiz! Arizangiz tasdiqlandi, kabinetingiz ochildi.",
  rejected: "Arizangiz rad etildi. Savolingiz bo'lsa, ofisimizga murojaat qiling.",
};

function Bubble({ time, children }: { time?: string; children: ReactNode }) {
  return (
    <div className="w-fit max-w-[85%] animate-rise rounded-lg rounded-bl-none bg-surface px-4 pb-2 pt-3">
      {children}
      {time && <p className="num mt-1 text-right text-small text-muted">{time}</p>}
    </div>
  );
}

function Conversation({ firstName, statusToken, telegramUrl, sentAt }: PendingApplication) {
  const { data } = $api.useQuery("get", "/api/v1/public/applications/{status_token}", { params: { path: { status_token: statusToken } } }, {
    refetchInterval: ({ state }) => (state.data?.status === "awaiting_telegram" ? CHECK_EVERY_MS : false),
  });
  const reply = telegramUrl ? data && REPLY[data.status] : SENT;

  return (
    <>
      <main className="flex flex-1 flex-col gap-3 bg-[radial-gradient(circle_at_1px_1px,var(--color-surface)_1px,transparent_0)] bg-[length:22px_22px] p-4" aria-live="polite">
        <Bubble time={formatTime(sentAt)}>Assalomu alaykum, {firstName}! Arizangizni tasdiqlash uchun telefon raqamingizni yuboring.</Bubble>
        {telegramUrl && !reply && (
          <>
            <ButtonLink href={telegramUrl} target="_blank" size="lg" className="max-w-[85%]">Raqamimni yuborish</ButtonLink>
            <p className="flex max-w-[85%] items-start gap-2 text-small text-muted">
              <LoaderCircle className="mt-0.5 size-4 shrink-0 animate-spin" aria-hidden />
              Telegram ochiladi. Botda "Boshlash" ni bosib, raqamingizni yuboring. Bu sahifa o'zi yangilanadi.
            </p>
          </>
        )}
        {reply && <Bubble>{reply}</Bubble>}
        {!telegramUrl && <p className="mx-auto max-w-sm rounded-md bg-card px-4 py-3 text-center text-small text-muted">Telegram bot hozircha ulanmagan. Operator raqamingizga qo'ng'iroq qilib tasdiqlaydi.</p>}
      </main>
      {reply && (
        <footer className="border-t border-line bg-card p-4">
          {data?.status === "approved"
            ? <ButtonLink href="/kabinet" size="lg" block>Kabinetga kirish</ButtonLink>
            : <ButtonLink href="/" size="lg" block>Saytga qaytish</ButtonLink>}
        </footer>
      )}
    </>
  );
}

export function TelegramChat() {
  const pending = usePending();
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col border-line sm:border-x">
      <header className="sticky top-0 z-10 flex h-16 items-center gap-3 border-b border-line bg-card px-2">
        <Link href="/ariza" aria-label="Orqaga" className="grid size-11 place-items-center rounded-md hover:bg-surface hover:text-gold"><ArrowLeft className="size-5.5" /></Link>
        <span className="grid size-10 place-items-center rounded-full border border-gold/50 bg-black"><RoofMark className="w-6" /></span>
        <div>
          <h1 className="font-semibold leading-5">IRONEX Cashback</h1>
          <p className="text-small text-muted">bot</p>
        </div>
      </header>
      {pending && <Conversation {...pending} />}
      {pending === null && (
        <main className="my-auto">
          <EmptyState icon={FileText} title="Avval ariza to'ldiring" text="Tasdiqlash ariza yuborilgandan keyin boshlanadi." action={<ButtonLink href="/ariza">Ariza to'ldirish</ButtonLink>} />
        </main>
      )}
    </div>
  );
}
