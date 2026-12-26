import type { Metadata } from "next";
import { Gifts } from "@/features/gifts/gifts";

export const metadata: Metadata = { title: "Sovg'alar" };

export default function Page() {
  return <Gifts />;
}
