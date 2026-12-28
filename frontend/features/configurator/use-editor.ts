"use client";

import { useDeferredValue, useMemo } from "react";
import type { Design } from "./design";
import { usePlan } from "./plan/use-plan";
import { buildModel, estimate } from "./project";
import { useSettings } from "./use-settings";

/** 3D tahrirlagich holati. Saytda bo'sh, adminkada mijozning uyi bilan ochiladi. */
export function useEditor(design?: Design | null) {
  const [state, dispatch] = usePlan(design?.plan);
  const { settings, ...actions } = useSettings(design?.settings);
  const { plan, house } = state;
  // Surgich surilayotganda oyna qotib qolmasin: og'ir hisob biroz ortda yuradi
  const shape = useDeferredValue(settings.house);
  const model = useMemo(() => buildModel(house, shape), [house, shape]);
  const result = useMemo(() => estimate(model, settings), [model, settings]);
  return {
    state, dispatch, ...actions,
    /** Reja chizib bo'lingan: hisob ko'rsatsa bo'ladi */
    ready: plan.closed,
    project: { plan: house, model, settings, estimate: result },
  };
}
export type Editor = ReturnType<typeof useEditor>;
