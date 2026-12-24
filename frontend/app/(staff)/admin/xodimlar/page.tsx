import type { Metadata } from "next";
import { StaffUsers } from "@/features/admin/staff-users";

export const metadata: Metadata = { title: "Xodimlar" };

export default function Page() {
  return <StaffUsers />;
}
