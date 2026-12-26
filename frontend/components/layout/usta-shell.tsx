"use client";

import type { ReactNode } from "react";
import { ustaNavigation } from "@/lib/navigation";
import { AuthGate } from "./auth-gate";
import { BottomNavigation } from "./bottom-navigation";
import { Sidebar } from "./sidebar";

/** Telefonda pastki menyu, keng ekranda chap panel */
export function UstaShell({ children }: { children: ReactNode }) {
  return (
    <AuthGate area="usta">
      <div className="lg:pl-60">
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-line lg:block">
          <Sidebar label="Usta kabineti" items={ustaNavigation} />
        </aside>
        <main className="mx-auto max-w-5xl px-4 pb-24 sm:px-6 lg:px-8 lg:pb-10 lg:pt-3">{children}</main>
        <BottomNavigation items={ustaNavigation} />
      </div>
    </AuthGate>
  );
}
