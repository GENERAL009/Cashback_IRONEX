import type { Metadata } from "next";
import { CoinGrants } from "@/features/admin/coin-grants";

export const metadata: Metadata = { title: "Coin berish" };

/** `?usta=`: Ustalar bo'limidan shu usta tanlangan holda ochiladi */
export default async function Page({ searchParams }: { searchParams: Promise<{ usta?: string }> }) {
  const { usta } = await searchParams;
  return <CoinGrants initialUstaId={usta ?? null} />;
}
