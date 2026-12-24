"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./button";

export function Pagination({ page, pageCount, total, onChange }: {
  page: number; pageCount: number; total: number; onChange: (page: number) => void;
}) {
  return (
    <nav aria-label="Sahifalar" className="flex items-center justify-between gap-3 border-t border-line px-4 py-2.5">
      <p className="text-small text-muted">Jami <span className="num text-ink">{total}</span></p>
      {pageCount > 1 && (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" aria-label="Oldingi sahifa" disabled={page === 0} onClick={() => onChange(page - 1)}>
            <ChevronLeft className="size-4" />
          </Button>
          <span className="num px-1 text-small">{page + 1} / {pageCount}</span>
          <Button variant="ghost" size="sm" aria-label="Keyingi sahifa" disabled={page >= pageCount - 1} onClick={() => onChange(page + 1)}>
            <ChevronRight className="size-4" />
          </Button>
        </div>
      )}
    </nav>
  );
}
