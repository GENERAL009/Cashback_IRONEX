"use client";

import { ChevronDown } from "lucide-react";
import type { Option } from "./field";

/** Ro'yxat ustidagi ixcham filtr. Bo'sh qiymat: hammasi */
export function FilterSelect({ label, value, onChange, options, allLabel }: {
  label: string; value: string; onChange: (value: string) => void; options: Option[]; allLabel?: string;
}) {
  return (
    <div className="relative">
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-11 w-full appearance-none truncate rounded-md border border-line bg-surface pl-3 pr-9 sm:pl-3.5 sm:pr-10 hover:border-line-strong focus:border-gold focus:outline-none"
      >
        {allLabel && <option value="">{allLabel}</option>}
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
    </div>
  );
}
