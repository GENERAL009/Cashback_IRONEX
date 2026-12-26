"use client";

import { useEffect, useState } from "react";

const PAGE_SIZE = 10;
const SEARCH_DELAY_MS = 300;

export type ListState<Ordering extends string = string> = {
  search: string;
  setSearch: (text: string) => void;
  ordering: Ordering | undefined;
  setOrdering: (ordering: Ordering) => void;
  page: number;
  pageSize: number;
  setPage: (page: number) => void;
};

/** Bo'sh filtr ("hammasi") so'rovga qo'shilmaydi */
type Chosen<F> = { [K in keyof F]?: Exclude<F[K], ""> };

/**
 * Server qidiradigan, saralaydigan va sahifalaydigan ro'yxat holati.
 * Qidiruv, filtr yoki saralash o'zgarsa, ro'yxat birinchi sahifadan boshlanadi.
 */
export function useList<F extends Record<string, string> = Record<never, never>, Ordering extends string = string>({
  filters, ordering: initial, pageSize = PAGE_SIZE,
}: { filters?: F; ordering?: Ordering; pageSize?: number } = {}) {
  const [search, setSearch] = useState("");
  const [settled, setSettled] = useState("");
  const [ordering, setOrdering] = useState(initial);
  const [page, setPage] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setSettled(search.trim()), search ? SEARCH_DELAY_MS : 0);
    return () => clearTimeout(timer);
  }, [search]);

  const chosen = Object.fromEntries(Object.entries(filters ?? {}).filter(([, value]) => value)) as Chosen<F>;
  const scope = JSON.stringify([settled, ordering, chosen]);
  const [previousScope, setPreviousScope] = useState(scope);
  if (scope !== previousScope) {
    setPreviousScope(scope);
    setPage(0);
  }

  const state: ListState<Ordering> = { search, setSearch, ordering, setOrdering, page, pageSize, setPage };
  return {
    state,
    /** So'rovga qo'shiladigan parametrlar */
    params: { ...chosen, search: settled || undefined, ordering, limit: pageSize, offset: page * pageSize },
  };
}
