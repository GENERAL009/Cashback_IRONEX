import type { Metadata } from "next";
import { Requests } from "@/features/admin/requests";

export const metadata: Metadata = { title: "So'rovlar" };

export default function Page() {
  return <Requests />;
}
