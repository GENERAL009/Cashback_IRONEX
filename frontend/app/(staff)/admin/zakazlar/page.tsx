import type { Metadata } from "next";
import { Orders } from "@/features/admin/orders";

export const metadata: Metadata = { title: "Zakazlar" };

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  return <Orders initialTab={tab === "qaytarish" ? "returns" : "orders"} />;
}
