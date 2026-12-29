import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Providers } from "@/components/providers";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "IRONEX Cashback", template: "%s | IRONEX Cashback" },
  description: "Ustalar uchun sodiqlik dasturi: coin yig'ing va uni sovg'aga almashtiring.",
  appleWebApp: { capable: true, title: "IRONEX", statusBarStyle: "black" },
};

export const viewport: Viewport = { themeColor: "#0b0a0c" };

/** Chrome o'rnatish hodisasini React yuklanishidan oldin ham yuborishi mumkin. Uni lib/install.ts ishlatadi. */
const KEEP_INSTALL_PROMPT = `addEventListener("beforeinstallprompt", function (event) { event.preventDefault(); window.installPrompt = event; });`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="uz" data-scroll-behavior="smooth">
      <head>
        <script dangerouslySetInnerHTML={{ __html: KEEP_INSTALL_PROMPT }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
