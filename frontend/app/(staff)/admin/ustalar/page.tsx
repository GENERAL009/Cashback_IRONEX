import type { Metadata } from "next";
import { Ustas } from "@/features/admin/ustas";

export const metadata: Metadata = { title: "Ustalar" };

export default function Page() {
  return <Ustas />;
}
