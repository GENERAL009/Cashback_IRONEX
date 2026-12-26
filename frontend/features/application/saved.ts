import { useSyncExternalStore } from "react";

const KEY = "ironex.application";
const noop = () => () => {};

/** Shu qurilmadan yuborilgan ariza. Holatini server faqat `statusToken` bilan aytadi. */
export type SavedApplication = { firstName: string; phone: string; statusToken: string; sentAt: string };

/** Javob bir necha soatdan keyin keladi: brauzer yopilib ochilsa ham ariza topilsin */
export const saveApplication = (application: SavedApplication) => localStorage.setItem(KEY, JSON.stringify(application));
export const forgetApplication = () => localStorage.removeItem(KEY);

/** undefined: hali o'qilmagan (server chizgan sahifa), null: ariza yuborilmagan */
export function useSavedApplication(): SavedApplication | null | undefined {
  const saved = useSyncExternalStore(noop, () => localStorage.getItem(KEY), () => undefined);
  return typeof saved === "string" ? JSON.parse(saved) : saved;
}
