import type { Metadata } from "next";
import { Promocodes } from "@/features/admin/promocodes";

export const metadata: Metadata = { title: "Promo kodlar" };

export default function Page() {
  return <Promocodes />;
}
