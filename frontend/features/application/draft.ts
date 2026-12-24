import { useSyncExternalStore } from "react";
import type { ApplicationInput } from "@/lib/demo/actions";

const KEY = "ironex.application-draft";
const noop = () => () => {};

/** Forma va Telegram tasdig'i orasida ma'lumotni shu tab ichida saqlaydi */
export const draft = {
  save: (values: ApplicationInput) => sessionStorage.setItem(KEY, JSON.stringify(values)),
  clear: () => sessionStorage.removeItem(KEY),
};

/** Birinchi chizilishdayoq to'g'ri ism chiqadi, namuna ism ko'rinib o'tmaydi */
export function useDraft(): ApplicationInput | null {
  const saved = useSyncExternalStore(noop, () => sessionStorage.getItem(KEY), () => null);
  return saved ? JSON.parse(saved) : null;
}
