import type { Metadata } from "next";
import { RouletteGame } from "@/features/roulette/roulette-game";

export const metadata: Metadata = { title: "Xush kelibsiz sovg'asi" };

export default function Page() {
  return <RouletteGame />;
}
