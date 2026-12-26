"use client";

import { useState } from "react";
import { ApiError } from "@/lib/api/client";
import { errorText } from "@/lib/use-action";

/** Kirish so'rovi. Xato toast bo'lib yo'qolib ketmaydi, forma ichida turadi. */
export function useAttempt() {
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<{ code: string; text: string } | null>(null);

  async function attempt(request: () => Promise<void>) {
    setPending(true);
    setFailure(null);
    try {
      await request();
    } catch (error) {
      setFailure({ code: error instanceof ApiError ? error.code : "", text: errorText(error) });
    } finally {
      setPending(false);
    }
  }
  return { attempt, pending, failure };
}
