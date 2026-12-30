"use client";

import { useSyncExternalStore } from "react";

/** Chrome ning o'rnatish oynasi. TypeScript bu hodisani bilmaydi, u faqat Chromium da bor. */
type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

declare global {
  interface Window {
    installPrompt?: InstallPrompt;
  }
  interface Navigator {
    /** Web Install API: Chrome 158 dan boshlab, hamma telefonda ham bor emas */
    install?: () => Promise<unknown>;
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

const isAndroid = () => /Android/i.test(navigator.userAgent);
const canInstall = () => window.installPrompt !== undefined && isAndroid();

/** Chrome o'rnatishga tayyor. Bu sahifa ochilgandan taxminan yarim daqiqa keyin bo'lishi mumkin. */
export const useCanInstall = () => useSyncExternalStore(subscribePrompt, canInstall, () => false);

/** Bundan tez kelgan rad javobi odamniki emas: brauzer oynani ko'rsatmagan */
const HUMAN_MS = 500;

/** Yangi Chrome oynani darhol ochadi, sahifada yarim daqiqa kutish shart emas */
async function installNow() {
  const startedAt = performance.now();
  try {
    await navigator.install?.();
    return "accepted";
  } catch (error) {
    const dismissed = error instanceof DOMException && error.name === "AbortError" && performance.now() - startedAt > HUMAN_MS;
    return dismissed ? "dismissed" : "unavailable";
  }
}

/**
 * Android ning o'rnatish oynasini ochadi. `unavailable`: brauzer oynani bermadi (Telegram ichida ochilgan,
 * ilova allaqachon o'rnatilgan yoki telefon emas), foydalanuvchiga qo'lda o'rnatish yo'li ko'rsatiladi.
 * Bosishdan keyin birinchi bo'lib shu chaqiriladi: orada boshqa narsa kutilsa, Chrome oynani ochmaydi.
 */
export async function promptInstall(): Promise<"accepted" | "dismissed" | "unavailable"> {
  const event = window.installPrompt;
  if (!event || !canInstall()) {
    return isAndroid() && "install" in navigator ? installNow() : "unavailable";
  }
  // Bitta hodisa faqat bir marta ishlaydi
  window.installPrompt = undefined;
  try {
    await event.prompt();
    return (await event.userChoice).outcome;
  } catch {
    return "unavailable";
  }
}
