"use client";

import { QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { ApiError, isSignedOut } from "@/lib/api/client";
import { SESSION_KEY } from "@/lib/api/session";
import { ToastProvider } from "./ui/toast";

const isTemporary = (error: Error) => !(error instanceof ApiError) || error.status === 0 || error.status >= 500;

function createQueries() {
  const queries: QueryClient = new QueryClient({
    queryCache: new QueryCache({
      onError(error, query) {
        // Sessiya tugagan: qobiq (AuthGate) buni ko'rib, kirish sahifasiga o'tkazadi
        if (isSignedOut(error) && query.queryKey[1] !== SESSION_KEY[1]) queries.resetQueries({ queryKey: SESSION_KEY });
      },
    }),
    defaultOptions: {
      queries: { staleTime: 30_000, retry: (count, error) => isTemporary(error) && count < 2 },
    },
  });
  return queries;
}

export function Providers({ children }: { children: ReactNode }) {
  const [queries] = useState(createQueries);
  return (
    <QueryClientProvider client={queries}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
}
