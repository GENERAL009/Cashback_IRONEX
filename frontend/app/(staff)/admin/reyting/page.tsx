import type { Metadata } from "next";
import { RankingAdmin } from "@/features/admin/ranking";

export const metadata: Metadata = { title: "Reyting" };

export default function Page() {
  return <RankingAdmin />;
}
