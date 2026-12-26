import type { Metadata } from "next";
import { Suspense } from "react";
import { FormPage } from "@/components/layout/form-page";
import { UstaLogin } from "@/features/auth/usta-login";

export const metadata: Metadata = { title: "Kirish" };

export default function Page() {
  return (
    <FormPage title="Kabinetga kirish" back="/">
      <Suspense><UstaLogin /></Suspense>
    </FormPage>
  );
}
