import type { Metadata } from "next";
import { Gifts } from "@/features/gifts/gifts";

export const metadata: Metadata = { title: "Sovg'alar" };

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  return <Gifts initialTab={tab === "dokon" ? "shop" : "levels"} />;
}
