import { useSyncExternalStore } from "react";

const KEY = "ironex.application";
const noop = () => () => {};

/** Yuborilgan ariza: Telegram tasdig'i sahifasi uning holatini kuzatadi */
export type PendingApplication = {
  firstName: string;
  statusToken: string;
  /** null: bot ulanmagan, ariza telefon orqali tekshiriladi */
  telegramUrl: string | null;
  sentAt: string;
};

/** Shu tab ichida saqlanadi: sahifa yangilansa ham ariza yo'qolmaydi */
export const savePending = (application: PendingApplication) => sessionStorage.setItem(KEY, JSON.stringify(application));

/** undefined: hali o'qilmagan (server chizgan sahifa), null: ariza yuborilmagan */
export function usePending(): PendingApplication | null | undefined {
  const saved = useSyncExternalStore(noop, () => sessionStorage.getItem(KEY), () => undefined);
  return typeof saved === "string" ? JSON.parse(saved) : saved;
}
