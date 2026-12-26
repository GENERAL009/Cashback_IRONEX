"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useToast } from "@/components/ui/toast";
import { ApiError, hasStatus, isSignedOut } from "./api/client";
import { SESSION_KEY } from "./api/session";

export function errorText(error: unknown) {
  if (error instanceof ApiError) return error.message;
  console.error(error);
  return "Kutilmagan xato. Qayta urinib ko'ring";
}

/** Amal davomida tugmani band qiladi, natijani toast bilan bildiradi va ekrandagi ma'lumotni yangilaydi. */
export function useAction() {
  const [pending, setPending] = useState(false);
  const queries = useQueryClient();
  const toast = useToast();

  async function run(action: () => Promise<unknown>, success?: string) {
    setPending(true);
    try {
      await action();
      await queries.invalidateQueries();
      if (success) toast(success);
      return true;
    } catch (error) {
      if (isSignedOut(error)) queries.resetQueries({ queryKey: SESSION_KEY });
      // Boshqa xodim ulgurib qolgan: ekrandagi holat eskirgan
      if (hasStatus(error, 409)) queries.invalidateQueries();
      toast(errorText(error), "error");
      return false;
    } finally {
      setPending(false);
    }
  }
  return { run, pending };
}
