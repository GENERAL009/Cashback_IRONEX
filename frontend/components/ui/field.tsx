"use client";

import { ChevronDown, Eye, EyeOff, type LucideIcon } from "lucide-react";
import { type ComponentProps, type ReactNode, useId, useState } from "react";
import { cn } from "@/lib/cn";
import { IconButton } from "./button";

const CONTROL =
  "w-full min-h-12 rounded-md border bg-surface px-3.5 text-ink transition-colors placeholder:text-muted/80 hover:border-line-strong focus:border-gold focus:outline-none disabled:opacity-50";

type FieldProps = { label: string; error?: string; hint?: string; icon?: LucideIcon; prefix?: string };

function Field({ id, label, error, hint, icon: Icon, prefix, children }: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-small font-medium text-muted">{label}</label>
      <div className="relative">
        {Icon && <Icon className="pointer-events-none absolute left-3.5 top-1/2 size-4.5 -translate-y-1/2 text-muted" aria-hidden />}
        {prefix && <span className={cn("pointer-events-none absolute top-1/2 -translate-y-1/2", Icon ? "left-11" : "left-3.5")} aria-hidden>{prefix}</span>}
        {children}
      </div>
      {(error || hint) && (
        <p id={`${id}-note`} className={cn("mt-1.5 text-small", error ? "text-error" : "text-muted")}>{error ?? hint}</p>
      )}
    </div>
  );
}

function controlProps(id: string, { error, hint, icon }: Omit<FieldProps, "label">) {
  return {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error || hint ? `${id}-note` : undefined,
    className: cn(CONTROL, icon && "pl-11", error ? "border-error" : "border-line"),
  };
}

export function Input({ label, error, hint, icon, prefix, className, ...props }: ComponentProps<"input"> & FieldProps) {
  const id = useId();
  const control = controlProps(id, { error, hint, icon });
  return (
    <Field id={id} {...{ label, error, hint, icon, prefix }}>
      <input {...control} {...props} className={cn(control.className, className)} />
    </Field>
  );
}

/** Yozilganini ko'rib olsa bo'ladi: telefonda adashish oson */
export function PasswordInput({ label, error, hint, icon, ...props }: Omit<ComponentProps<"input">, "type"> & Omit<FieldProps, "prefix">) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const control = controlProps(id, { error, hint, icon });
  return (
    <Field id={id} {...{ label, error, hint, icon }}>
      <input maxLength={128} autoCapitalize="none" spellCheck={false} {...control} {...props} type={shown ? "text" : "password"} className={cn(control.className, "pr-12")} />
      <span className="absolute inset-y-0 right-0.5 grid place-items-center">
        <IconButton label={shown ? "Parolni yashirish" : "Parolni ko'rsatish"} className="text-muted" onClick={() => setShown(!shown)}>
          {shown ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
        </IconButton>
      </span>
    </Field>
  );
}

export function Textarea({ label, error, hint, className, ...props }: ComponentProps<"textarea"> & Omit<FieldProps, "icon">) {
  const id = useId();
  const control = controlProps(id, { error, hint });
  return (
    <Field id={id} {...{ label, error, hint }}>
      <textarea rows={3} {...control} {...props} className={cn(control.className, "py-3", className)} />
    </Field>
  );
}

export type Option<V extends string = string> = { value: V; label: string };

export function Select({ label, error, hint, icon, options, placeholder, ...props }: ComponentProps<"select"> & FieldProps & {
  options: Option[]; placeholder?: string;
}) {
  const id = useId();
  const control = controlProps(id, { error, hint, icon });
  return (
    <Field id={id} {...{ label, error, hint, icon }}>
      <select {...control} {...props} className={cn(control.className, "appearance-none pr-10", props.value === "" && "text-muted")}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value} className="bg-surface text-ink">{option.label}</option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 size-4.5 -translate-y-1/2 text-muted" aria-hidden />
    </Field>
  );
}

/** Surgich. `text`: tanlangan qiymat ko'rinishi, masalan "27°" */
export function RangeInput({ label, text, value, onChange, ...props }: Omit<ComponentProps<"input">, "value" | "onChange"> & {
  label: string; text: string; value: number; onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-small font-medium text-muted">{label}</label>
        <output htmlFor={id} className="num text-h3 font-semibold text-gold-light">{text}</output>
      </div>
      <input id={id} type="range" {...props} value={value} aria-valuetext={text} onChange={(event) => onChange(event.target.valueAsNumber)} className="h-11 w-full cursor-pointer accent-gold" />
    </div>
  );
}

/** Bir nechta variantdan bittasi: yonma-yon tugmalar ko'rinishida */
export function Segmented<V extends string | number>({ label, options, value, onChange, error }: {
  label: string; options: readonly { value: V; label: string; disabled?: boolean }[]; value: V | null; onChange: (value: V) => void; error?: string;
}) {
  const name = useId();
  return (
    <fieldset aria-describedby={error ? `${name}-note` : undefined}>
      <legend className="mb-1.5 text-small font-medium text-muted">{label}</legend>
      <div className={cn("flex gap-1 rounded-lg border bg-surface p-1", error ? "border-error" : "border-line")}>
        {options.map((option) => (
          <label key={option.value} className="relative flex-1 cursor-pointer has-disabled:cursor-not-allowed">
            <input type="radio" name={name} aria-invalid={error ? true : undefined} checked={value === option.value} disabled={option.disabled} onChange={() => onChange(option.value)} className="peer sr-only" />
            <span className="grid min-h-11 place-items-center whitespace-nowrap rounded-md px-2 font-semibold text-muted transition-colors hover:text-ink peer-checked:bg-gold peer-checked:text-on-gold peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold peer-disabled:opacity-40">
              {option.label}
            </span>
          </label>
        ))}
      </div>
      {error && <p id={`${name}-note`} className="mt-1.5 text-small text-error">{error}</p>}
    </fieldset>
  );
}

/** Bir nechta variantni tanlash mumkin */
export function Choices({ label, options, value, onChange, error }: {
  label: string; options: string[]; value: string[]; onChange: (value: string[]) => void; error?: string;
}) {
  const id = useId();
  return (
    <fieldset aria-describedby={error ? `${id}-note` : undefined}>
      <legend className="mb-1.5 text-small font-medium text-muted">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option} className="relative cursor-pointer">
            <input
              type="checkbox"
              checked={value.includes(option)}
              aria-invalid={error ? true : undefined}
              onChange={(event) => onChange(event.target.checked ? [...value, option] : value.filter((item) => item !== option))}
              className="peer sr-only"
            />
            <span className={cn(
              "grid min-h-11 place-items-center rounded-md border bg-surface px-3.5 font-medium text-muted transition-colors hover:text-ink peer-checked:border-gold peer-checked:bg-gold peer-checked:text-on-gold peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold",
              error ? "border-error" : "border-line",
            )}>
              {option}
            </span>
          </label>
        ))}
      </div>
      {error && <p id={`${id}-note`} className="mt-1.5 text-small text-error">{error}</p>}
    </fieldset>
  );
}

/** Foydalanuvchi faqat 9 ta raqam yozadi, qiymat "+998XXXXXXXXX" ko'rinishida saqlanadi */
export function PhoneInput({ value, onChange, ...props }: Omit<ComponentProps<"input">, "value" | "onChange"> & FieldProps & {
  value: string; onChange: (value: string) => void;
}) {
  const local = value.replace(/^\+998/, "");
  const shown = local.replace(/^(\d{2})(\d{0,3})(\d{0,2})(\d{0,2}).*$/, (_, ...groups) => groups.slice(0, 4).filter(Boolean).join(" "));
  return (
    <Input
      type="tel"
      inputMode="numeric"
      autoComplete="tel-national"
      placeholder="90 123 45 67"
      {...props}
      prefix="+998"
      value={shown}
      className={cn("num", props.icon ? "pl-[5.75rem]" : "pl-[3.9rem]")}
      onChange={(event) => {
        let digits = event.target.value.replace(/\D/g, "");
        if (digits.length > 9 && digits.startsWith("998")) digits = digits.slice(3);
        onChange(digits ? `+998${digits.slice(0, 9)}` : "");
      }}
    />
  );
}

export function Checkbox({ label, error, ...props }: ComponentProps<"input"> & { label: ReactNode; error?: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="flex min-h-11 cursor-pointer items-center gap-3">
        <input
          id={id}
          type="checkbox"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-note` : undefined}
          className="size-5 shrink-0 accent-gold"
          {...props}
        />
        <span>{label}</span>
      </label>
      {error && <p id={`${id}-note`} className="text-small text-error">{error}</p>}
    </div>
  );
}

export function Toggle({ label, hideLabel, checked, onChange, disabled }: {
  label: string; hideLabel?: boolean; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex min-h-11 items-center gap-3 disabled:opacity-50"
    >
      <span className={cn("relative h-6 w-11 rounded-full border transition-colors", checked ? "border-gold bg-gold" : "border-line-strong bg-surface")}>
        <span className={cn("absolute left-0.5 top-0.5 size-4.5 rounded-full transition-transform", checked ? "translate-x-5 bg-on-gold" : "bg-muted")} />
      </span>
      <span className={cn(hideLabel && "sr-only")}>{label}</span>
    </button>
  );
}
