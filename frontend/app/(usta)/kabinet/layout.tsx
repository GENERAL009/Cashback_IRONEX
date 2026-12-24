import type { ReactNode } from "react";
import { SectionLayout } from "@/components/section-layout";
import { ustaNavigation } from "@/lib/navigation";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <SectionLayout label="Usta kabineti" navigation={ustaNavigation}>
      {children}
    </SectionLayout>
  );
}
