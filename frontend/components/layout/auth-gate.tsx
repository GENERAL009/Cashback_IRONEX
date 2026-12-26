"use client";

import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect } from "react";
import { ErrorState, PageSkeleton } from "@/components/ui/states";
import { isSignedOut } from "@/lib/api/client";
import { homeFor, useSession } from "@/lib/api/session";
import { errorText } from "@/lib/use-action";

/** Himoyalangan bo'lim. Kirmagan odam kirish sahifasiga, boshqa roldagi odam o'z bo'limiga o'tadi. */
export function AuthGate({ area, children }: { area: "usta" | "staff"; children: ReactNode }) {
  const { user, error, retry } = useSession();
  const router = useRouter();
  const pathname = usePathname();

  const allowed = user !== undefined && (user.role === "usta") === (area === "usta");
  const signedOut = isSignedOut(error);
  const target = user && !allowed ? homeFor(user) : signedOut ? `${area === "staff" ? "/kirish/xodim" : "/kirish"}?next=${encodeURIComponent(pathname)}` : null;

  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);

  if (allowed) return children;
  return (
    <main className="mx-auto max-w-5xl p-4 pt-20 sm:p-6 sm:pt-20">
      {error && !signedOut
        ? <ErrorState title="Yuklab bo'lmadi" text={errorText(error)} onRetry={() => retry()} />
        : <PageSkeleton />}
    </main>
  );
}
