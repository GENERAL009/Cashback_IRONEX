"use client";

import { ErrorState } from "@/components/ui/states";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center">
      <ErrorState title="Sahifani ochib bo'lmadi" text="Qayta urinib ko'ring. Takrorlansa, administratorga xabar bering." onRetry={reset} />
    </main>
  );
}
