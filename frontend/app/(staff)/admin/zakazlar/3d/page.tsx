import type { Metadata } from "next";
import { OrderEditor } from "@/features/admin/order-editor";
import { EDITOR_OPEN } from "@/features/configurator/availability";
import { EditorClosed } from "@/features/configurator/editor-closed";

export const metadata: Metadata = { title: "3D zakaz" };

/** `sorov`: mijozning so'rovi. Bo'lmasa, zakaz noldan yig'iladi. */
export default async function Page({ searchParams }: { searchParams: Promise<{ sorov?: string }> }) {
  const { sorov } = await searchParams;
  if (EDITOR_OPEN) return <OrderEditor key={sorov} leadId={sorov} />;
  const text = "Hozircha zakazni \"Oddiy zakaz\" tugmasi bilan yarating.";
  return sorov
    ? <EditorClosed text={text} href="/admin/sorovlar" back="So'rovlarga qaytish" />
    : <EditorClosed text={text} href="/admin/zakazlar" back="Zakazlarga qaytish" />;
}
