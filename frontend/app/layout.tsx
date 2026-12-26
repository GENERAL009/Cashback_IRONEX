import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Providers } from "@/components/providers";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "IRONEX Cashback", template: "%s | IRONEX Cashback" },
  description: "Ustalar uchun sodiqlik dasturi: mijoz olib keling, har bir zakazdan 4% gacha cashback oling.",
};

export const viewport: Viewport = { themeColor: "#0b0a0c" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="uz" data-scroll-behavior="smooth">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
