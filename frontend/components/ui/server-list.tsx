"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import { type ReactNode, useEffect } from "react";
import { cn } from "@/lib/cn";
import type { ListState } from "@/lib/use-list";
import { Pagination } from "./pagination";
import { QueryView } from "./query-view";
import { ListSkeleton } from "./states";

export type PageQuery<T> = Pick<UseQueryResult<{ items: T[]; count: number }, Error>, "data" | "error" | "refetch" | "isPlaceholderData">;

/** Server sahifalaydigan ro'yxat: yuklanish, bo'sh holat va sahifalar. Qatorlarni `children` chizadi. */
export function ServerList<T>({ query, list, empty, children }: {
  query: PageQuery<T>; list: Pick<ListState, "page" | "pageSize" | "setPage">; empty: ReactNode; children: (items: T[]) => ReactNode;
}) {
  const { page, pageSize, setPage } = list;
  const pageCount = Math.max(1, Math.ceil((query.data?.count ?? 0) / pageSize));
  const settled = query.data !== undefined && !query.isPlaceholderData;

  // Oxirgi sahifadagi qatorlar tugasa (masalan, tasdiqlangach), bitta oldinga qaytadi
  useEffect(() => {
    if (settled && page >= pageCount) setPage(pageCount - 1);
  }, [settled, page, pageCount, setPage]);

  return (
    <QueryView query={query} skeleton={<ListSkeleton />}>
      {({ items, count }) => count === 0 ? empty : (
        <div className={cn("transition-opacity", query.isPlaceholderData && "opacity-60")}>
          {children(items)}
          <Pagination page={page} pageCount={pageCount} total={count} onChange={setPage} />
        </div>
      )}
    </QueryView>
  );
}
