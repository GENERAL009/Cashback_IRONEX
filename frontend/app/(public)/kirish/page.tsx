import type { Metadata } from "next";
import { Suspense } from "react";
import { FormPage } from "@/components/layout/form-page";
import { Login } from "@/features/auth/login";

export const metadata: Metadata = { title: "Kirish" };

export default function Page() {
  return (
    <FormPage title="Kirish" back="/">
      <Suspense><Login /></Suspense>
    </FormPage>
  );
}
