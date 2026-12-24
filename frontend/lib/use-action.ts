"use client";

import { useState } from "react";
import { useToast } from "@/components/ui/toast";
import { ActionError } from "./demo/actions";

/** Amal davomida tugmani band qiladi, natija yoki xatoni toast bilan ko'rsatadi. */
export function useAction() {
  const [pending, setPending] = useState(false);
  const toast = useToast();

  async function run(action: () => Promise<unknown>, success?: string) {
    setPending(true);
    try {
      await action();
      if (success) toast(success);
      return true;
    } catch (error) {
      if (!(error instanceof ActionError)) console.error(error);
      toast(error instanceof ActionError ? error.message : "Kutilmagan xato. Qayta urinib ko'ring", "error");
      return false;
    } finally {
      setPending(false);
    }
  }
  return { run, pending };
}
