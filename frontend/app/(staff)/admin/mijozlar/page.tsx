import type { Metadata } from "next";
import { Clients } from "@/features/admin/clients";

export const metadata: Metadata = { title: "Mijozlar" };

export default function Page() {
  return <Clients />;
}
