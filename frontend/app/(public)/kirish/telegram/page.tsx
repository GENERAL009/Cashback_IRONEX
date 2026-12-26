import type { Metadata } from "next";
import { FormPage } from "@/components/layout/form-page";
import { TelegramReturn } from "@/features/auth/telegram-return";

export const metadata: Metadata = { title: "Telegram orqali kirish", robots: { index: false } };

export default function Page() {
  return (
    <FormPage title="Telegram orqali kirish" back="/kirish">
      <div className="panel"><TelegramReturn /></div>
    </FormPage>
  );
}
