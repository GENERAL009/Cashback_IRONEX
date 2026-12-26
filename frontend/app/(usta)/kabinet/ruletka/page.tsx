import type { Metadata } from "next";
import { FeatureGate } from "@/components/layout/feature-gate";
import { RouletteGame } from "@/features/roulette/roulette-game";

export const metadata: Metadata = { title: "Xush kelibsiz sovg'asi" };

export default function Page() {
  return <FeatureGate feature="roulette"><RouletteGame /></FeatureGate>;
}
