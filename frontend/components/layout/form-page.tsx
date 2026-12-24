import { ArrowLeft } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { DemoNotice } from "./demo-notice";

/** Ariza va kirish sahifalari: chapda forma, keng ekranda o'ngda tom surati. `demo`: forma hali serverga yozmaydi. */
export function FormPage({ title, text, back, demo, children }: { title: string; text?: string; back: string; demo?: boolean; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      {demo && <DemoNotice />}
      <div className="grid flex-1 lg:grid-cols-[minmax(0,34rem)_1fr]">
        <div className="flex flex-col px-4 pb-10 sm:px-10">
          <header className="flex h-18 items-center gap-2">
            <Link href={back} aria-label="Orqaga" className="-ml-2 grid size-11 place-items-center rounded-md hover:bg-surface hover:text-gold"><ArrowLeft className="size-5.5" /></Link>
            <Logo withProduct />
          </header>
          <main className="mx-auto w-full max-w-md pt-4 lg:my-auto">
            <h1 className="text-h1 font-bold">{title}</h1>
            {text && <p className="mt-2 text-muted">{text}</p>}
            <div className="mt-6">{children}</div>
          </main>
        </div>
        <div className="relative hidden border-l border-line lg:block">
          <Image src="/images/roof-closeup.webp" alt="" fill sizes="60vw" className="object-cover" />
          <div className="absolute inset-0 bg-linear-to-r from-black/70 to-transparent" />
        </div>
      </div>
    </div>
  );
}
