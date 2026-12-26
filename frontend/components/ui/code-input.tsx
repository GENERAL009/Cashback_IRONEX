"use client";

import type { ComponentProps } from "react";
import { Input } from "./field";

export const CODE_LENGTH = 6;

/** 6 xonali kod: kirish, autentifikator va sovg'a topshirish uchun. Qiymatda faqat raqamlar turadi. */
export function CodeInput({ value, onChange, ...props }: Omit<ComponentProps<typeof Input>, "value" | "onChange"> & {
  value: string; onChange: (code: string) => void;
}) {
  return (
    <Input
      inputMode="numeric"
      autoComplete="one-time-code"
      placeholder="000 000"
      {...props}
      className="num text-h2 font-bold tracking-widest text-ink placeholder:font-normal"
      value={value.replace(/(\d{3})(?=\d)/, "$1 ")}
      onChange={(event) => onChange(event.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH))}
    />
  );
}
