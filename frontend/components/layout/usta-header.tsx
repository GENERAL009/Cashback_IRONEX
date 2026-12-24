"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Notifications } from "./notifications";

/** Usta kabineti sahifalarining yuqori qatori. `back` berilsa, orqaga havola chiqadi. */
export function UstaHeader({ title, subtitle, back, leading }: { title: string; subtitle?: string; back?: string; leading?: ReactNode }) {
  return (
    <header className="flex min-h-16 items-center gap-2 py-2">
      {back && (
        <Link href={back} aria-label="Orqaga" className="-ml-2 grid size-11 shrink-0 place-items-center rounded-md hover:bg-surface hover:text-gold">
          <ArrowLeft className="size-5.5" />
        </Link>
      )}
      {leading}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[1.25rem] font-bold leading-7 lg:text-h2">{title}</h1>
        {subtitle && <p className="text-small text-muted">{subtitle}</p>}
      </div>
      <Notifications />
    </header>
  );
}
