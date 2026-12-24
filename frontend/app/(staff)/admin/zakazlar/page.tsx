import type { Metadata } from "next";
import { Orders } from "@/features/admin/orders";

export const metadata: Metadata = { title: "Zakazlar" };

export default function Page() {
  return <Orders />;
}
