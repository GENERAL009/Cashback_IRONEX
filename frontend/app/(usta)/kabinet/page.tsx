import type { Metadata } from "next";
import { UstaDashboard } from "@/features/dashboard/usta-dashboard";

export const metadata: Metadata = { title: "Usta kabineti" };

export default function Page() {
  return <UstaDashboard />;
}
