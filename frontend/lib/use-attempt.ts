"use client";

import { useState } from "react";
import { ApiError } from "./api/client";
import { errorText } from "./use-action";

export type Failure = { code: string; text: string; attemptsLeft?: number; retryAfter?: number };

/** Kirish yoki ariza yuborish. Xato toast bo'lib yo'qolib ketmaydi, forma ichida turadi. */
export function useAttempt() {
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);

  async function attempt(request: () => Promise<void>) {
    setPending(true);
    setFailure(null);
    try {
      await request();
    } catch (error) {
      const known = error instanceof ApiError ? error : undefined;
      setFailure({ code: known?.code ?? "", text: errorText(error), attemptsLeft: known?.attemptsLeft, retryAfter: known?.retryAfter });
    } finally {
      setPending(false);
    }
  }
  return { attempt, pending, failure };
}
