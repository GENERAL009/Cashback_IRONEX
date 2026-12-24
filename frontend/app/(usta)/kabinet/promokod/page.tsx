import type { Metadata } from "next";
import { PromoRedeem } from "@/features/promo/promo-redeem";

export const metadata: Metadata = { title: "Promokod" };

export default function Page() {
  return <PromoRedeem />;
}
