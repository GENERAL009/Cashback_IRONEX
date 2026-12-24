import type { Metadata } from "next";
import { Leaderboard } from "@/features/leaderboard/leaderboard";

export const metadata: Metadata = { title: "Reyting" };

export default function Page() {
  return <Leaderboard />;
}
