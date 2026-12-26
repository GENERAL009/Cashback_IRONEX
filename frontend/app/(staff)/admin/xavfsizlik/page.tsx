import type { Metadata } from "next";
import { Security } from "@/features/auth/security";

export const metadata: Metadata = { title: "Xavfsizlik" };

export default function Page() {
  return <Security />;
}
