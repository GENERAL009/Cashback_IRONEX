"use client";

import { type ComponentProps, useState } from "react";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { Input } from "./field";

const MAX = 999_999_999_999;

function parseInteger(text: string) {
  const digits = text.replace(/\D/g, "");
  return digits ? Math.min(Number(digits), MAX) : null;
}

type NumberProps = { value: number | null; onChange: (value: number | null) => void };

/** Butun son, mingliklar bo'shliq bilan ajratiladi. Bo'sh maydon: null */
export function NumberInput({ value, onChange, className, ...props }: Omit<ComponentProps<typeof Input>, keyof NumberProps> & NumberProps) {
  return (
    <Input
      inputMode="numeric"
      autoComplete="off"
      {...props}
      className={cn("num", className)}
      value={value === null ? "" : formatNumber(value)}
      onChange={(event) => onChange(parseInteger(event.target.value))}
    />
  );
}

const CELL =
  "num min-h-11 w-full min-w-0 rounded-md border bg-surface px-2.5 transition-colors placeholder:text-muted/70 hover:border-line-strong focus:border-gold focus:outline-none disabled:opacity-50";

type CellProps = { label: string; placeholder?: string; invalid?: boolean; disabled?: boolean; className?: string };

/** Jadval katagidagi butun son. Nomi ustun sarlavhasida, shuning uchun label faqat ekran o'quvchi uchun. */
export function NumberCell({ label, value, onChange, invalid, className = "text-right", ...props }: CellProps & NumberProps) {
  return (
    <input
      type="text"
      inputMode="numeric"
      aria-label={label}
      aria-invalid={invalid || undefined}
      {...props}
      className={cn(CELL, invalid ? "border-error" : "border-line", className)}
      value={value === null ? "" : formatNumber(value)}
      onChange={(event) => onChange(parseInteger(event.target.value))}
    />
  );
}

const rateText = (bps: number | null) => (bps === null ? "" : String(bps / 100).replace(".", ","));

function parseRate(text: string) {
  const value = Number.parseFloat(text.replace(",", "."));
  return Number.isNaN(value) ? null : Math.round(value * 100);
}

/** Foiz katagi: "2,5" yoziladi, 250 bazis punkt saqlanadi */
export function RateCell({ label, value, onChange, invalid, className = "text-right", ...props }: CellProps & NumberProps) {
  // Yozish paytida "2," kabi oraliq matn yo'qolib qolmasin
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <span className="relative block">
      <input
        type="text"
        inputMode="decimal"
        aria-label={label}
        aria-invalid={invalid || undefined}
        {...props}
        className={cn(CELL, "pr-6.5", invalid ? "border-error" : "border-line", className)}
        value={draft ?? rateText(value)}
        onChange={(event) => {
          const text = event.target.value.replace(/[^\d.,]/g, "").replace(".", ",").slice(0, 5);
          setDraft(text);
          onChange(parseRate(text));
        }}
        onBlur={() => setDraft(null)}
      />
      <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-small text-muted" aria-hidden>%</span>
    </span>
  );
}
