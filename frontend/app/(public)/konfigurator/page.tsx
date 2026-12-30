import type { Metadata } from "next";
import { Logo } from "@/components/brand/logo";
import { SITE_EDITOR_OPEN } from "@/features/configurator/availability";
import { Configurator } from "@/features/configurator/configurator";
import { EditorClosed } from "@/features/configurator/editor-closed";

export const metadata: Metadata = { title: "3D konfigurator" };

export default function Page() {
  if (SITE_EDITOR_OPEN) return <Configurator />;
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center">
      <Logo />
      <EditorClosed text="3D konfigurator tez orada ochiladi." href="/" back="Bosh sahifaga" />
    </main>
  );
}
