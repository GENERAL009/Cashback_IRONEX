import type { Metadata } from "next";
import { LevelSettings } from "@/features/admin/level-settings";

export const metadata: Metadata = { title: "Foiz va bosqichlar" };

export default function Page() {
  return <LevelSettings />;
}
