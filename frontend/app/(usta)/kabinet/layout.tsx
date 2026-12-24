import type { ReactNode } from "react";
import { UstaShell } from "@/components/layout/usta-shell";

export default function Layout({ children }: { children: ReactNode }) {
  return <UstaShell>{children}</UstaShell>;
}
