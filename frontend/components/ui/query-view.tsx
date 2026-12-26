"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { errorText } from "@/lib/use-action";
import { ErrorState, PageSkeleton } from "./states";

type Query<T> = Pick<UseQueryResult<T, Error>, "data" | "error" | "refetch">;

/** So'rovning uch holati: yuklanmoqda, xato, tayyor. Yangilanayotganda oldingi ma'lumot ko'rinib turadi. */
export function QueryView<T>({ query, skeleton = <PageSkeleton />, children }: {
  query: Query<T>; skeleton?: ReactNode; children: (data: T) => ReactNode;
}) {
  if (query.data !== undefined) return children(query.data);
  if (query.error) return <ErrorState title="Yuklab bo'lmadi" text={errorText(query.error)} onRetry={() => query.refetch()} />;
  return skeleton;
}
