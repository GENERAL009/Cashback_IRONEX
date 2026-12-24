import type { Metadata } from "next";
import { CashbackApprovals } from "@/features/admin/cashback-approvals";

export const metadata: Metadata = { title: "Cashback tasdiqlari" };

export default function Page() {
  return <CashbackApprovals />;
}
