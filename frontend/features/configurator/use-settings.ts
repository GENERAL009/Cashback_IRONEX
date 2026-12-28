"use client";

import { useMemo, useState } from "react";
import { PROFILES } from "./catalog";
import { DEFAULT_SETTINGS, type House, type Material, type PartKey, type Settings } from "./project";

/** Rejadan tashqari hamma tanlov va uni o'zgartirish yo'llari */
export function useSettings(initial = DEFAULT_SETTINGS) {
  const [settings, setSettings] = useState(initial);
  const actions = useMemo(() => {
    return {
      change: (changes: Partial<Settings>) => setSettings((now) => ({ ...now, ...changes })),
      changeHouse: (changes: Partial<House>) => setSettings((now) => ({ ...now, house: { ...now.house, ...changes } })),
      changeMaterial: (part: PartKey, changes: Partial<Material>) =>
        setSettings((now) => ({
          ...now,
          materials: { ...now.materials, [part]: { ...now.materials[part], ...changes } },
          // Gofra almashsa, list eni ham o'shaniki bo'ladi
          house: changes.profile ? { ...now.house, sheets: { ...now.house.sheets, [part]: PROFILES[changes.profile].sheet } } : now.house,
        })),
    };
  }, []);
  return { settings, ...actions };
}
