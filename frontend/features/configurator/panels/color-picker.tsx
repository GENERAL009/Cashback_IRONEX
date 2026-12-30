"use client";

import { Check } from "lucide-react";
import { useId } from "react";
import { COLORS, colorOf, type Ral } from "../catalog";

type Props<V> = {
  label: string;
  value: Ral | V;
  onChange: (value: Ral | V) => void;
  /** Birinchi turadigan "Tom rangida" tanlovi: qiymati null, rangi `hex` */
  auto?: { label: string; hex: string };
};

/** RAL ranglar. `auto` berilsa, null qiymat ham tanlanadi. */
export function ColorPicker<V extends null = never>({ label, value, onChange, auto }: Props<V>) {
  const name = useId();
  const color = value === null ? null : colorOf(value);
  const options = [
    ...(auto ? [{ value: null as V, text: auto.label, hex: auto.hex }] : []),
    ...COLORS.map(({ ral, name: title, hex }) => ({ value: ral, text: `${ral}, ${title}`, hex })),
  ];
  return (
    <fieldset>
      <legend className="mb-2.5 flex w-full items-baseline justify-between gap-3">
        <span className="font-semibold">{label}</span>
        <span className="text-small text-muted">{color ? `${color.ral}, ${color.name}` : auto?.label}</span>
      </legend>
      <div className={auto ? "grid grid-cols-6 gap-2.5 sm:grid-cols-11" : "grid grid-cols-5 gap-2.5"}>
        {options.map((option) => (
          <label key={option.text} title={option.text} className="relative cursor-pointer">
            <input type="radio" name={name} checked={value === option.value} onChange={() => onChange(option.value)} aria-label={option.text} className="peer sr-only" />
            <span
              className="grid h-12 place-items-center rounded-md border border-line-strong ring-gold ring-offset-2 ring-offset-card transition-shadow peer-checked:ring-2 peer-focus-visible:ring-2"
              style={{ backgroundColor: option.hex }}
            >
              {value === option.value
                ? <Check className="size-5 rounded-full bg-black/70 p-0.5 text-gold-light" aria-hidden />
                : option.value === null && <span className="rounded-sm bg-black/70 px-1.5 text-small font-semibold text-ink" aria-hidden>Tom</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
