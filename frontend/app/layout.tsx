import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { ToastProvider } from "@/components/ui/toast";
import { SessionProvider } from "@/lib/api/session";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "IRONEX Cashback", template: "%s | IRONEX Cashback" },
  description: "Ustalar uchun sodiqlik dasturi: mijoz olib keling, har bir zakazdan 4% gacha cashback oling.",
};

export const viewport: Viewport = { themeColor: "#0b0a0c" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="uz">
      <body>
        <SessionProvider>
          <ToastProvider>{children}</ToastProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
