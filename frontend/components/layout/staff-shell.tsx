"use client";

import { KeyRound, Lock, LogOut, Menu } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { IconButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { ApiError } from "@/lib/api/client";
import { $api } from "@/lib/api/query";
import { useSession, useSignOut } from "@/lib/api/session";
import type { StaffRole } from "@/lib/api/types";
import { STAFF_ROLE } from "@/lib/domain/labels";
import { isActive, staffNavigation } from "@/lib/navigation";
import { useAction } from "@/lib/use-action";
import { AuthGate } from "./auth-gate";
import { Sidebar } from "./sidebar";

/** Yangi ariza va so'rovlar soni sahifa yangilanmasa ham menyuda ko'rinadi */
const CHECK_EVERY_MS = 60_000;

const SECURITY_PAGE = "/admin/xavfsizlik";

function SessionFooter() {
  const { user } = useSession();
  const signOut = useSignOut();
  const { run, pending } = useAction();
  if (!user) return null;
  const role = STAFF_ROLE[user.role as StaffRole];
  return (
    <div className="flex items-center">
      <div className="min-w-0 flex-1 pl-2 text-small leading-4.5">
        <p className="truncate font-semibold">{user.full_name || role}</p>
        {user.full_name && <p className="truncate text-muted">{role}</p>}
      </div>
      <Link href={SECURITY_PAGE} aria-label="Xavfsizlik" title="Xavfsizlik" className="grid size-11 place-items-center rounded-md text-muted hover:bg-surface hover:text-ink"><KeyRound className="size-4.5" /></Link>
      <IconButton label="Chiqish" className="text-muted" disabled={pending} onClick={() => run(signOut)}><LogOut className="size-4.5" /></IconButton>
    </div>
  );
}

/** Server autentifikatorni majburiy qilgan bo'lsa, uni ulamaguncha boshqa sahifalar ochilmaydi */
function useTotpSetup(error: Error | null) {
  const required = error instanceof ApiError && error.code === "totp_setup_required";
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (required && pathname !== SECURITY_PAGE) router.replace(SECURITY_PAGE);
  }, [required, pathname, router]);
}

function Panel({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  const { isAdmin } = useSession();
  const pathname = usePathname();
  const locked = !isAdmin && staffNavigation.some(({ adminOnly, href }) => adminOnly && isActive(href, pathname));
  const { data, error } = $api.useQuery("get", "/api/v1/staff/dashboard", {}, { refetchInterval: CHECK_EVERY_MS });
  useTotpSetup(error);

  useEffect(() => {
    if (open) drawer.current?.showModal();
    else drawer.current?.close();
  }, [open]);

  const sidebar = (
    <Sidebar
      label="Adminka"
      items={isAdmin ? staffNavigation : staffNavigation.filter(({ adminOnly }) => !adminOnly)}
      counts={data && {
        "/admin/invoice": data.pending.applications,
        "/admin/sorovlar": data.pending.leads,
        "/admin/sovgalar": data.pending.gift_claims,
      }}
      footer={<SessionFooter />}
      onNavigate={() => setOpen(false)}
    />
  );

  return (
    <div className="lg:pl-60">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-line lg:block">{sidebar}</aside>
      <dialog
        ref={drawer}
        aria-label="Menyu"
        onClose={() => setOpen(false)}
        onMouseDown={(event) => event.target === event.currentTarget && setOpen(false)}
        className="m-0 h-dvh max-h-none w-72 max-w-[85vw] border-r border-line bg-card text-ink backdrop:bg-black/80 lg:hidden"
      >
        {sidebar}
      </dialog>
      <div className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-line bg-black px-2 lg:hidden">
        <IconButton label="Menyu" onClick={() => setOpen(true)}><Menu className="size-5.5" /></IconButton>
        <Logo />
      </div>
      <main className="mx-auto max-w-[1440px] p-4 sm:p-6 lg:px-8 lg:py-7">
        {locked ? <EmptyState icon={Lock} title="Bu bo'lim faqat admin uchun" text="Kerak bo'lsa, adminga murojaat qiling." /> : children}
      </main>
    </div>
  );
}

export function StaffShell({ children }: { children: ReactNode }) {
  return <AuthGate area="staff"><Panel>{children}</Panel></AuthGate>;
}
