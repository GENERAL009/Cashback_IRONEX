"use client";

import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import type { Option } from "./field";

/** Ro'yxat ustidagi filtr va jadval katagi uchun ixcham tanlov. `emptyLabel`: bo'sh qiymatning nomi */
export function CompactSelect<V extends string>({ label, value, onChange, options, emptyLabel, disabled, invalid, className }: {
  label: string; value: V | ""; onChange: (value: V | "") => void; options: Option<V>[]; emptyLabel?: string;
  disabled?: boolean; invalid?: boolean; className?: string;
}) {
  return (
    <div className={cn("relative", className)}>
      <select
        aria-label={label}
        aria-invalid={invalid || undefined}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value as V | "")}
        className={cn(
          "min-h-11 w-full appearance-none truncate rounded-md border bg-surface pl-3 pr-8 focus:border-gold focus:outline-none disabled:opacity-50",
          invalid ? "border-error" : "border-line hover:border-line-strong",
        )}
      >
        {emptyLabel && <option value="">{emptyLabel}</option>}
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
    </div>
  );
}
