"use client";

import { type FormEvent, useState } from "react";

type Errors<T> = Partial<Record<keyof T, string>>;

/** Yengil forma holati. Xatolar birinchi yuborishdan keyin ko'rinadi va yozish davomida yangilanadi. */
export function useForm<T extends object>(initial: T, validate: (values: T) => Errors<T>) {
  const [values, setValues] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const errors: Errors<T> = submitted ? validate(values) : {};

  function set<K extends keyof T>(key: K, value: T[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  /** Forma to'g'ri bo'lsa, handler ni chaqiradi. Aks holda birinchi xatoga fokus beradi. */
  function handle(handler: (values: T) => void) {
    return (event?: FormEvent) => {
      event?.preventDefault();
      setSubmitted(true);
      if (Object.keys(validate(values)).length === 0) return handler(values);
      requestAnimationFrame(() => document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());
    };
  }

  return { values, errors, set, handle };
}

export const isPhone = (value: string) => /^\+998\d{9}$/.test(value);
export const PHONE_ERROR = "Telefon raqamni to'liq kiriting: 90 123 45 67";
