import type { ReactNode } from "react";
import { SectionLayout } from "@/components/section-layout";
import { staffNavigation } from "@/lib/navigation";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <SectionLayout label="Adminka" navigation={staffNavigation}>
      {children}
    </SectionLayout>
  );
}
