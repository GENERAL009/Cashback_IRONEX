"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { homeFor, useSession } from "@/lib/api/session";

/** Kirgan odam kirish sahifasida turib qolmaydi: kabinet, adminka yoki o'zi so'ragan sahifaga o'tadi */
export function useSignedInRedirect() {
  const next = useSearchParams().get("next");
  const { user } = useSession();
  const router = useRouter();
  useEffect(() => {
    if (user) router.replace(homeFor(user, next));
  }, [user, next, router]);
}
