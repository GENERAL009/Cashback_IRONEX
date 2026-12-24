import type { Metadata } from "next";
import { TelegramChat } from "@/features/application/telegram-chat";

export const metadata: Metadata = { title: "Telegram orqali tasdiqlash" };

export default function Page() {
  return <TelegramChat />;
}
