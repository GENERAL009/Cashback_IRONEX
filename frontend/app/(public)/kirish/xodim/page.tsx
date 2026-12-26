import type { Metadata } from "next";
import { Suspense } from "react";
import { FormPage } from "@/components/layout/form-page";
import { StaffLogin } from "@/features/auth/staff-login";

export const metadata: Metadata = { title: "Xodimlar uchun kirish" };

export default function Page() {
  return (
    <FormPage title="Xodimlar uchun kirish" back="/kirish">
      <Suspense><StaffLogin /></Suspense>
    </FormPage>
  );
}
