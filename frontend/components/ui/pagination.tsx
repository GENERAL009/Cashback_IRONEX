"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { IconButton } from "./button";

export function Pagination({ page, pageCount, total, onChange }: {
  page: number; pageCount: number; total: number; onChange: (page: number) => void;
}) {
  return (
    <nav aria-label="Sahifalar" className="flex items-center justify-between gap-3 min-h-14 border-t border-line px-3 py-1.5 sm:px-5">
      <p className="text-small text-muted">Jami <span className="num text-ink">{total}</span></p>
      {pageCount > 1 && (
        <div className="flex items-center gap-1">
          <IconButton label="Oldingi sahifa" disabled={page === 0} onClick={() => onChange(page - 1)}><ChevronLeft className="size-4.5" /></IconButton>
          <span className="num px-1 text-small">{page + 1} / {pageCount}</span>
          <IconButton label="Keyingi sahifa" disabled={page >= pageCount - 1} onClick={() => onChange(page + 1)}><ChevronRight className="size-4.5" /></IconButton>
        </div>
      )}
    </nav>
  );
}
