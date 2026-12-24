"use client";

import { ArrowDown, ArrowUp, ChevronsUpDown, type LucideIcon } from "lucide-react";
import { type ReactNode, useState } from "react";
import { cn } from "@/lib/cn";
import { Pagination } from "./pagination";
import { EmptyState } from "./states";

export type Column<T> = {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Berilsa, ustun saralanadi */
  sort?: (row: T) => string | number;
  align?: "right";
  /** Shu kenglikdan kichik ekranda yashiriladi */
  from?: "sm" | "md" | "lg" | "xl";
  /** Uzun matn: bir necha qatorga bo'linishi mumkin */
  wrap?: boolean;
};

const HIDE = { sm: "hidden sm:table-cell", md: "hidden md:table-cell", lg: "hidden lg:table-cell", xl: "hidden xl:table-cell" };

type Props<T> = {
  caption: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  pageSize?: number;
  onSelect?: (row: T) => void;
  selected?: string;
  emptyIcon?: LucideIcon;
  emptyTitle?: string;
  emptyText?: string;
  /** Qisqa ro'yxatda son va sahifalar qatori kerak emas */
  footer?: boolean;
};

export function DataTable<T>({
  caption, columns, rows, rowKey, pageSize = 10, onSelect, selected, emptyIcon,
  emptyTitle = "Hech narsa topilmadi", emptyText = "Qidiruv yoki filtrni o'zgartirib ko'ring.", footer = true,
}: Props<T>) {
  const [sort, setSort] = useState<{ key: string; desc: boolean } | null>(null);
  const [requestedPage, setPage] = useState(0);

  const sorter = columns.find((column) => column.key === sort?.key)?.sort;
  const sorted = sorter
    ? rows.toSorted((a, b) => {
        const [x, y] = [sorter(a), sorter(b)];
        const order = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
        return sort?.desc ? -order : order;
      })
    : rows;
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const page = Math.min(requestedPage, pageCount - 1);
  const visible = sorted.slice(page * pageSize, (page + 1) * pageSize);

  const cellClass = (column: Column<T>) => cn(
    "px-2 first:pl-4 last:pr-4 sm:px-3 sm:first:pl-5 sm:last:pr-5",
    !column.wrap && "sm:whitespace-nowrap",
    column.align === "right" && "text-right",
    column.from && HIDE[column.from],
  );

  if (rows.length === 0) return <EmptyState icon={emptyIcon} title={emptyTitle} text={emptyText} />;

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-line text-small text-muted">
              {columns.map((column) => {
                const active = sort?.key === column.key;
                const Icon = !active ? ChevronsUpDown : sort.desc ? ArrowDown : ArrowUp;
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={active ? (sort.desc ? "descending" : "ascending") : undefined}
                    className={cn(cellClass(column), "h-11 whitespace-nowrap font-medium")}
                  >
                    {column.sort ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSort({ key: column.key, desc: active ? !sort.desc : false });
                          setPage(0);
                        }}
                        className={cn("inline-flex h-11 items-center gap-1 hover:text-ink", active && "text-gold")}
                      >
                        {column.header}
                        <Icon className="size-3.5" aria-hidden />
                      </button>
                    ) : column.header}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => {
              const key = rowKey(row);
              return (
                <tr
                  key={key}
                  onClick={onSelect && (() => onSelect(row))}
                  aria-selected={selected === undefined ? undefined : selected === key}
                  className={cn(
                    "h-14 border-b border-line/70 transition-colors last:border-0",
                    onSelect && "cursor-pointer hover:bg-surface/60",
                    selected === key && "bg-gold/8 shadow-[inset_3px_0_0_var(--color-gold)]",
                  )}
                >
                  {columns.map((column, index) => (
                    <td key={column.key} className={cellClass(column)}>
                      {index === 0 && onSelect ? (
                        <button
                          type="button"
                          className="min-h-11 text-left"
                          onClick={(event) => {
                            event.stopPropagation();
                            onSelect(row);
                          }}
                        >
                          {column.cell(row)}
                        </button>
                      ) : column.cell(row)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {footer && <Pagination page={page} pageCount={pageCount} total={rows.length} onChange={setPage} />}
    </>
  );
}
