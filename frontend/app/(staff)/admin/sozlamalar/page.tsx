import type { Metadata } from "next";
import { LevelSettings } from "@/features/admin/level-settings";

export const metadata: Metadata = { title: "Sozlamalar" };

export default function Page() {
  return <LevelSettings />;
}
