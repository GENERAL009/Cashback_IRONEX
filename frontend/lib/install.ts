"use client";

import { useSyncExternalStore } from "react";

/** Chrome ning o'rnatish oynasi. TypeScript bu hodisani bilmaydi, u faqat Chromium da bor. */
type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

declare global {
  interface Window {
    installPrompt?: InstallPrompt;
  }
}

const STANDALONE = "(display-mode: standalone)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(STANDALONE);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/** Sayt bosh ekrandagi belgidan, ilova bo'lib ochilgan */
export const useIsInstalled = () => useSyncExternalStore(subscribe, () => window.matchMedia(STANDALONE).matches, () => false);

function subscribePrompt(onChange: () => void) {
  window.addEventListener("beforeinstallprompt", onChange);
  return () => window.removeEventListener("beforeinstallprompt", onChange);
}

const canInstall = () => window.installPrompt !== undefined && /Android/i.test(navigator.userAgent);

/** Chrome o'rnatishga tayyor. Bu sahifa ochilgandan taxminan yarim daqiqa keyin bo'lishi mumkin. */
export const useCanInstall = () => useSyncExternalStore(subscribePrompt, canInstall, () => false);

/**
 * Android ning o'rnatish oynasini ochadi. `unavailable`: brauzer oynani bermadi (Telegram ichida ochilgan,
 * ilova allaqachon o'rnatilgan yoki telefon emas), foydalanuvchiga qo'lda o'rnatish yo'li ko'rsatiladi.
 */
export async function promptInstall(): Promise<"accepted" | "dismissed" | "unavailable"> {
  const event = window.installPrompt;
  if (!event || !canInstall()) return "unavailable";
  // Bitta hodisa faqat bir marta ishlaydi
  window.installPrompt = undefined;
  try {
    await event.prompt();
    return (await event.userChoice).outcome;
  } catch {
    return "unavailable";
  }
}
