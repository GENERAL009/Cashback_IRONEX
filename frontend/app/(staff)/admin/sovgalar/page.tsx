import type { Metadata } from "next";
import { GiftsAdmin } from "@/features/admin/gifts";

export const metadata: Metadata = { title: "Sovg'alar" };

export default function Page() {
  return <GiftsAdmin />;
}
