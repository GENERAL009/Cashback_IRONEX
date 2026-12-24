import type { Metadata } from "next";
import { FormPage } from "@/components/layout/form-page";
import { StaffLoginForm } from "@/features/auth/staff-login-form";

export const metadata: Metadata = { title: "Kirish" };

export default function Page() {
  return (
    <FormPage title="Xodimlar uchun kirish" text="Operator va admin telefon va parol bilan kiradi." back="/">
      <StaffLoginForm />
    </FormPage>
  );
}
