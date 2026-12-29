"use client";

import { type ChangeEvent, type ComponentProps, useState } from "react";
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

/** Jadval katagidagi matn */
export function TextCell({ label, value, onChange, invalid, className, ...props }: CellProps & { value: string; onChange: (value: string) => void; maxLength?: number }) {
  return (
    <input
      type="text"
      autoComplete="off"
      aria-label={label}
      aria-invalid={invalid || undefined}
      {...props}
      className={cn(CELL, "font-semibold", invalid ? "border-error" : "border-line", className)}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

const decimalText = (value: number | null) => (value === null ? "" : String(value).replace(".", ","));

function parseDecimal(text: string) {
  const value = Number.parseFloat(text.replace(",", "."));
  return Number.isNaN(value) ? null : value;
}

/** O'nlik son matni. Yozish paytida "2," kabi oraliq matn yo'qolmaydi. */
function useDecimalText({ value, onChange }: NumberProps) {
  const [draft, setDraft] = useState<string | null>(null);
  return {
    inputMode: "decimal" as const,
    value: draft ?? decimalText(value),
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      const text = event.target.value.replace(/[^\d.,]/g, "").replace(".", ",").slice(0, 7);
      setDraft(text);
      onChange(parseDecimal(text));
    },
    onBlur: () => setDraft(null),
  };
}

type DecimalProps = Omit<ComponentProps<typeof Input>, keyof NumberProps | "min" | "max"> & {
  value: number; onChange: (value: number) => void; min: number; max: number;
};

/** Metrdagi o'lcham: "1,07". Yozilayotganda chegaradan chiqqan son e'tiborsiz qoladi, hisob buzilmaydi. */
export function DecimalInput({ value, onChange, min, max, ...props }: DecimalProps) {
  const [typed, setTyped] = useState<number | null>(value);
  const isInside = (number: number | null) => number !== null && number >= min && number <= max;
  const text = useDecimalText({
    value,
    onChange: (next) => {
      setTyped(next);
      if (next !== null && isInside(next)) onChange(next);
    },
  });
  return (
    <Input
      autoComplete="off"
      {...props}
      {...text}
      className="num"
      onFocus={() => setTyped(value)}
      onBlur={() => {
        if (typed !== null && !isInside(typed)) onChange(Math.min(Math.max(typed, min), max));
        text.onBlur();
      }}
    />
  );
}

/** Bo'sh qoldirsa bo'ladigan o'lcham. Bo'sh yoki nol: null */
export function OptionalDecimalInput({ value, onChange, max, ...props }: Omit<ComponentProps<typeof Input>, keyof NumberProps | "max"> & NumberProps & { max: number }) {
  const text = useDecimalText({ value, onChange: (next) => onChange(next ? Math.min(next, max) : null) });
  return <Input autoComplete="off" {...props} {...text} className="num" />;
}

/** Foiz: "2,5" yoziladi, 250 bazis punkt saqlanadi */
function useRateText({ value, onChange }: NumberProps) {
  return useDecimalText({
    value: value === null ? null : value / 100,
    onChange: (next) => onChange(next === null ? null : Math.round(next * 100)),
  });
}

export function RateCell({ label, value, onChange, invalid, className = "text-right", ...props }: CellProps & NumberProps) {
  const text = useRateText({ value, onChange });
  return (
    <span className="relative block">
      <input
        type="text"
        aria-label={label}
        aria-invalid={invalid || undefined}
        {...props}
        {...text}
        className={cn(CELL, "pr-6.5", invalid ? "border-error" : "border-line", className)}
      />
      <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-small text-muted" aria-hidden>%</span>
    </span>
  );
}

export function RateInput({ label, value, onChange, ...props }: Omit<ComponentProps<typeof Input>, keyof NumberProps> & NumberProps) {
  const text = useRateText({ value, onChange });
  return <Input label={`${label}, %`} autoComplete="off" {...props} {...text} className="num" />;
}
