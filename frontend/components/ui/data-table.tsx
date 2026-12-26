"use client";

import { ArrowDown, ArrowUp, ChevronsUpDown, type LucideIcon } from "lucide-react";
import { type ReactNode, useState } from "react";
import { cn } from "@/lib/cn";
import type { ListState } from "@/lib/use-list";
import { Pagination } from "./pagination";
import { type PageQuery, ServerList } from "./server-list";
import { EmptyState } from "./states";

export type Column<T, Ordering extends string = string> = {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Brauzerda saralash qiymati: DataTable uchun */
  sort?: (row: T) => string | number;
  /** Serverdagi saralash maydoni: ServerTable uchun */
  ordering?: Ordering;
  align?: "right";
  /** Jadval shu endan (px) boshlab ko'rsatadigan ustun */
  from?: keyof typeof SHOW_FROM;
  /** Uzun matn: bir necha qatorga bo'linishi mumkin */
  wrap?: boolean;
};

type Shared<T, Ordering extends string> = {
  caption: string;
  columns: Column<T, Ordering>[];
  rowKey: (row: T) => string;
  onSelect?: (row: T) => void;
  selected?: string;
  emptyIcon?: LucideIcon;
  emptyTitle?: string;
  emptyText?: string;
};
type Sort = { key: string; desc: boolean };

/** Jadval eni, px. Ekranga qaralmaydi: yonida menyu yoki panel tursa ham ustunlar kartaga sig'adi */
const SHOW_FROM = {
  340: "hidden @min-[340px]:table-cell",
  450: "hidden @min-[450px]:table-cell",
  590: "hidden @min-[590px]:table-cell",
  700: "hidden @min-[700px]:table-cell",
  760: "hidden @min-[760px]:table-cell",
  900: "hidden @min-[900px]:table-cell",
  960: "hidden @min-[960px]:table-cell",
  1120: "hidden @min-[1120px]:table-cell",
};

/** Qaysi ustun oxirgi ko'rinishidan qat'i nazar, o'ng chekkada bir xil joy qoladi */
const ROW = "after:table-cell after:w-1.5 sm:after:w-2.5";

const cellClass = <T,>({ wrap, align, from }: Column<T>) => cn(
  "px-1.5 first:pl-3 sm:px-2.5 sm:first:pl-5",
  !wrap && "sm:whitespace-nowrap",
  align === "right" && "text-right",
  from && SHOW_FROM[from],
);

/** Qator ichidagi tugma, havola va menyu o'z ishini qiladi, qatorni ochmaydi */
const isControl = (target: EventTarget) => (target as Element).closest("button, a, [role=menu]") !== null;

function SortButton({ header, sort, onClick }: { header: string; sort: Sort | null; onClick: () => void }) {
  const Icon = !sort ? ChevronsUpDown : sort.desc ? ArrowDown : ArrowUp;
  return (
    <button type="button" onClick={onClick} className={cn("inline-flex h-11 items-center gap-1 hover:text-ink", sort && "text-gold")}>
      {header}
      <Icon className="size-3.5" aria-hidden />
    </button>
  );
}

/** Faqat chizadi. Qatorlarni kim saralab, sahifalashini DataTable yoki ServerTable hal qiladi. */
function Table<T>({ caption, columns, rows, rowKey, onSelect, selected, sort, isSortable, onSort }: Shared<T, string> & {
  rows: T[]; sort: Sort | null; isSortable: (column: Column<T>) => boolean; onSort: (column: Column<T>, desc: boolean) => void;
}) {
  return (
    <div className="@container overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className={cn(ROW, "border-b border-line text-small text-muted")}>
            {columns.map((column) => {
              const active = sort?.key === column.key ? sort : null;
              return (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={active ? (active.desc ? "descending" : "ascending") : undefined}
                  className={cn(cellClass(column), "h-11 whitespace-nowrap font-medium")}
                >
                  {isSortable(column)
                    ? <SortButton header={column.header} sort={active} onClick={() => onSort(column, active ? !active.desc : false)} />
                    : column.header}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const key = rowKey(row);
            return (
              <tr
                key={key}
                onClick={onSelect && ((event) => !isControl(event.target) && onSelect(row))}
                aria-selected={selected === undefined ? undefined : selected === key}
                className={cn(
                  ROW,
                  "h-14 border-b border-line/70 transition-colors last:border-0",
                  onSelect && "cursor-pointer hover:bg-surface/60",
                  selected === key && "bg-gold/8 shadow-[inset_3px_0_0_var(--color-gold)]",
                )}
              >
                {columns.map((column, index) => (
                  <td key={column.key} className={cellClass(column)}>
                    {index === 0 && onSelect ? (
                      <button type="button" className="min-h-11 text-left" onClick={() => onSelect(row)}>{column.cell(row)}</button>
                    ) : column.cell(row)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const NOT_FOUND = { title: "Hech narsa topilmadi", text: "Qidiruv yoki filtrni o'zgartirib ko'ring." };

/** Hammasi yuklangan kichik ro'yxat: brauzerning o'zi saralaydi va sahifalaydi. */
export function DataTable<T>({ rows, pageSize = 10, footer = true, emptyIcon, emptyTitle = NOT_FOUND.title, emptyText = NOT_FOUND.text, ...table }: Shared<T, string> & {
  rows: T[];
  pageSize?: number;
  /** Qisqa ro'yxatda son va sahifalar qatori kerak emas */
  footer?: boolean;
}) {
  const [sort, setSort] = useState<Sort | null>(null);
  const [requestedPage, setPage] = useState(0);
  if (rows.length === 0) return <EmptyState icon={emptyIcon} title={emptyTitle} text={emptyText} />;

  const sorter = table.columns.find((column) => column.key === sort?.key)?.sort;
  const sorted = sorter
    ? rows.toSorted((a, b) => {
        const [x, y] = [sorter(a), sorter(b)];
        const order = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
        return sort?.desc ? -order : order;
      })
    : rows;
  const pageCount = Math.ceil(rows.length / pageSize);
  const page = Math.min(requestedPage, pageCount - 1);

  return (
    <>
      <Table
        {...table}
        rows={sorted.slice(page * pageSize, (page + 1) * pageSize)}
        sort={sort}
        isSortable={(column) => column.sort !== undefined}
        onSort={(column, desc) => {
          setSort({ key: column.key, desc });
          setPage(0);
        }}
      />
      {footer && <Pagination page={page} pageCount={pageCount} total={rows.length} onChange={setPage} />}
    </>
  );
}

/** O'sib boradigan ro'yxat: qidiruv, saralash va sahifalash serverda. Holati `useList` da. */
export function ServerTable<T, Ordering extends string = string>({ query, list, emptyIcon, emptyTitle = NOT_FOUND.title, emptyText = NOT_FOUND.text, columns, ...table }: Shared<T, Ordering> & {
  query: PageQuery<T>; list: ListState<Ordering>;
}) {
  const { ordering, setOrdering } = list;
  const sorted = columns.find((column) => column.ordering && ordering?.replace("-", "") === column.ordering);
  return (
    <ServerList query={query} list={list} empty={<EmptyState icon={emptyIcon} title={emptyTitle} text={emptyText} />}>
      {(items) => (
        <Table
          {...table}
          columns={columns as Column<T>[]}
          rows={items}
          sort={sorted ? { key: sorted.key, desc: ordering!.startsWith("-") } : null}
          isSortable={(column) => column.ordering !== undefined}
          onSort={(column, desc) => setOrdering(`${desc ? "-" : ""}${column.ordering}` as Ordering)}
        />
      )}
    </ServerList>
  );
}
