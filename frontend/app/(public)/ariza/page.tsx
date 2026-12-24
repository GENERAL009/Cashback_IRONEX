import type { Metadata } from "next";
import { FormPage } from "@/components/layout/form-page";
import { ApplicationForm } from "@/features/application/application-form";

export const metadata: Metadata = { title: "Usta arizasi" };

export default function Page() {
  return (
    <FormPage demo title="Usta arizasi" text="Ma'lumotlaringizni kiriting, operator tekshirib kabinetingizni ochadi." back="/">
      <ApplicationForm />
    </FormPage>
  );
}
