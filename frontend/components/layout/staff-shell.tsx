"use client";

import { LogIn, LogOut, Menu, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { Button, buttonClass, IconButton } from "@/components/ui/button";
import { useSession } from "@/lib/api/session";
import { useDemo } from "@/lib/demo/store";
import { formatPhone } from "@/lib/format";
import { staffNavigation } from "@/lib/navigation";
import { DemoNotice } from "./demo-notice";
import { Sidebar } from "./sidebar";

function SessionFooter() {
  const { user, logout } = useSession();
  if (!user) {
    return <Link href="/kirish" className={buttonClass({ variant: "secondary", block: true })}><LogIn className="size-4" aria-hidden />Xodim sifatida kirish</Link>;
  }
  return (
    <div className="flex items-center gap-2">
      <ShieldCheck className="ml-2 size-5 shrink-0 text-gold" aria-hidden />
      <div className="min-w-0 flex-1 text-small leading-4">
        <p className="font-semibold">{user.role === "admin" ? "Admin" : "Operator"}</p>
        <p className="num truncate text-muted">{formatPhone(user.phone)}</p>
      </div>
      <Button variant="ghost" size="sm" aria-label="Chiqish" title="Chiqish" onClick={logout}><LogOut className="size-4" /></Button>
    </div>
  );
}

export function StaffShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  const applications = useDemo((state) => state.applications);
  const approvals = useDemo((state) => state.approvals);
  const claims = useDemo((state) => state.claims);

  useEffect(() => {
    if (open) drawer.current?.showModal();
    else drawer.current?.close();
  }, [open]);

  const sidebar = (
    <Sidebar
      label="Adminka"
      items={staffNavigation}
      counts={{
        "/admin/invoice": applications.filter((item) => item.status === "new").length,
        "/admin/cashback": approvals.filter((item) => item.status === "waiting").length,
        "/admin/sovgalar": claims.filter((item) => item.status === "requested").length,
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
      <DemoNotice />
      <div className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-line bg-black px-2 lg:hidden">
        <IconButton label="Menyu" onClick={() => setOpen(true)}><Menu className="size-5.5" /></IconButton>
        <Logo />
      </div>
      <main className="mx-auto max-w-[1440px] p-4 sm:p-6 lg:px-8 lg:py-7">{children}</main>
    </div>
  );
}
