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

  /** Forma to'g'ri to'ldirilganmi. Aks holda xatolarni ko'rsatib, birinchisiga fokus beradi. */
  function check() {
    setSubmitted(true);
    if (Object.keys(validate(values)).length === 0) return true;
    requestAnimationFrame(() => document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());
    return false;
  }

  function handle(handler: (values: T) => void) {
    return (event?: FormEvent) => {
      event?.preventDefault();
      if (check()) handler(values);
    };
  }

  return { values, errors, set, check, handle };
}

export const isPhone = (value: string) => /^\+998\d{9}$/.test(value);
export const PHONE_ERROR = "Telefon raqamni to'liq kiriting: 90 123 45 67";

export const MIN_PASSWORD = 8;
export const PASSWORD_ERROR = `Kamida ${MIN_PASSWORD} ta belgi`;
