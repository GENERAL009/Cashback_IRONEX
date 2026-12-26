import type { Metadata } from "next";
import { FormPage } from "@/components/layout/form-page";
import { ApplicationStatus } from "@/features/application/application-status";

export const metadata: Metadata = { title: "Ariza holati", robots: { index: false } };

export default function Page() {
  return (
    <FormPage title="Arizangiz holati" back="/">
      <ApplicationStatus />
    </FormPage>
  );
}
