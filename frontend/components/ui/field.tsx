"use client";

import { ChevronDown, type LucideIcon } from "lucide-react";
import { type ComponentProps, type ReactNode, useId } from "react";
import { cn } from "@/lib/cn";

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

export function Textarea({ label, error, hint, className, ...props }: ComponentProps<"textarea"> & Omit<FieldProps, "icon">) {
  const id = useId();
  const control = controlProps(id, { error, hint });
  return (
    <Field id={id} {...{ label, error, hint }}>
      <textarea rows={3} {...control} {...props} className={cn(control.className, "py-3", className)} />
    </Field>
  );
}

export type Option = { value: string; label: string };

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
