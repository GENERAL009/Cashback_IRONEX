import type { Metadata } from "next";
import { Invoices } from "@/features/admin/invoices";

export const metadata: Metadata = { title: "Invoice" };

export default function Page() {
  return <Invoices />;
}
