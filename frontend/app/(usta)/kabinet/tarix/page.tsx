import type { Metadata } from "next";
import { History } from "@/features/wallet/history";

export const metadata: Metadata = { title: "Tarix" };

export default function Page() {
  return <History />;
}
