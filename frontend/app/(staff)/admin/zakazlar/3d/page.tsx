import type { Metadata } from "next";
import { OrderEditor } from "@/features/admin/order-editor";

export const metadata: Metadata = { title: "3D zakaz" };

/** `sorov`: mijozning so'rovi. Bo'lmasa, zakaz noldan yig'iladi. */
export default async function Page({ searchParams }: { searchParams: Promise<{ sorov?: string }> }) {
  const { sorov } = await searchParams;
  return <OrderEditor key={sorov} leadId={sorov} />;
}
