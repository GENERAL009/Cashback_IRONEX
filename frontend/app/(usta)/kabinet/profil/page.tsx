import type { Metadata } from "next";
import { Profile } from "@/features/profile/profile";

export const metadata: Metadata = { title: "Profil" };

export default function Page() {
  return <Profile />;
}
