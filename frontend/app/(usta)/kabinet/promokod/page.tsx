import type { Metadata } from "next";
import { FeatureGate } from "@/components/layout/feature-gate";
import { PromoRedeem } from "@/features/promo/promo-redeem";

export const metadata: Metadata = { title: "Promokod" };

export default function Page() {
  return <FeatureGate feature="promocodes"><PromoRedeem /></FeatureGate>;
}
