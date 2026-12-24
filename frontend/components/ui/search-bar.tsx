"use client";

import { Search, X } from "lucide-react";

export function SearchBar({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return (
    <div className="relative col-span-2 min-w-0 flex-1 basis-56">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4.5 -translate-y-1/2 text-muted" aria-hidden />
      <input
        type="text"
        role="searchbox"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-11 w-full rounded-md border border-line bg-surface pl-11 pr-11 placeholder:text-muted/80 hover:border-line-strong focus:border-gold focus:outline-none"
      />
      {value && (
        <button type="button" aria-label="Qidiruvni tozalash" onClick={() => onChange("")} className="absolute right-0 top-0 grid size-11 place-items-center text-muted hover:text-ink">
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}
