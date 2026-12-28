"use client";

import { useMemo, useState } from "react";
import { type ExtraKey, PROFILES } from "./catalog";
import { DEFAULT_SETTINGS, type EstimateRow, type House, type Material, type PartKey, type Settings } from "./project";

/** Rejadan tashqari hamma tanlov va uni o'zgartirish yo'llari */
export function useSettings() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const actions = useMemo(() => {
    const changeMaterial = (part: PartKey, changes: Partial<Material>) =>
      setSettings((now) => ({
        ...now,
        materials: { ...now.materials, [part]: { ...now.materials[part], ...changes } },
        // Gofra almashsa, list eni ham o'shaniki bo'ladi
        house: changes.profile ? { ...now.house, sheets: { ...now.house.sheets, [part]: PROFILES[changes.profile].sheet } } : now.house,
      }));
    return {
      change: (changes: Partial<Settings>) => setSettings((now) => ({ ...now, ...changes })),
      changeHouse: (changes: Partial<House>) => setSettings((now) => ({ ...now, house: { ...now.house, ...changes } })),
      changeMaterial,
      /** Smetadagi narx: qaysi qatorga tegishli bo'lsa, o'sha joyda saqlanadi */
      changePrice: (key: EstimateRow["key"], price: number) => {
        if (key in DEFAULT_SETTINGS.materials) changeMaterial(key as PartKey, { price });
        else if (key in DEFAULT_SETTINGS.extras) setSettings((now) => ({ ...now, extras: { ...now.extras, [key as ExtraKey]: price } }));
        else setSettings((now) => ({ ...now, trims: now.trims.map((chosen) => (chosen.id === key ? { ...chosen, price } : chosen)) }));
      },
    };
  }, []);
  return { settings, ...actions };
}
