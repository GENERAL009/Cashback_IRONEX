import type { Metadata } from "next";
import { RouletteAdmin } from "@/features/admin/roulette";

export const metadata: Metadata = { title: "Ruletka" };

export default function Page() {
  return <RouletteAdmin />;
}
