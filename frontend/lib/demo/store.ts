"use client";

/**
 * NAMUNA MA'LUMOTLAR QATLAMI.
 * Backendda hali yo'q amallar shu yerda, faqat shu brauzerda (localStorage) bajariladi.
 * Endpoint tayyor bo'lgach, actions.ts dagi funksiya API chaqiruviga almashtiriladi.
 */
import { useSyncExternalStore } from "react";
import { type DemoState, initialState } from "./data";

const STORAGE_KEY = "ironex.demo.v1";
const listeners = new Set<() => void>();
let state: DemoState | null = null;

function load(): DemoState {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? { ...initialState, ...JSON.parse(saved) } : initialState;
  } catch {
    return initialState;
  }
}

export function getState(): DemoState {
  return (state ??= load());
}

export function setState(update: (current: DemoState) => Partial<DemoState>) {
  state = { ...getState(), ...update(getState()) };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Xotira to'lgan yoki yopiq: o'zgarish sahifa yangilanguncha saqlanadi
  }
  listeners.forEach((listener) => listener());
}

export function resetDemo() {
  setState(() => initialState);
}

/** Boshqa tabdagi o'zgarish: kabinet va adminka yonma-yon ochiq bo'lsa ham mos turadi */
function onStorage(event: StorageEvent) {
  if (event.key !== STORAGE_KEY) return;
  state = null;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

/** Selector faqat holatning mavjud qismini qaytarsin, yangi obyekt yaratmasin. */
export function useDemo<T>(selector: (state: DemoState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => selector(getState()),
    () => selector(initialState),
  );
}
