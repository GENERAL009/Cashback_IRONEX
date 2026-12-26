"use client";

import { useEffect, useState } from "react";

/** Orqaga sanoq, soniyada: `start(60)` uni qaytadan boshlaydi */
export function useCountdown(initial: number) {
  const [left, start] = useState(initial);
  useEffect(() => {
    if (left <= 0) return;
    const timer = setTimeout(() => start(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);
  return [left, start] as const;
}
