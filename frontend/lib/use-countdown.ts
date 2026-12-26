"use client";

import { useEffect, useState } from "react";

/**
 * Orqaga sanoq, soniyada. Tugash vaqtidan hisoblanadi: odam SMS yoki Telegramga o'tib,
 * brauzer orqa fonda sekinlashsa ham, qaytganda to'g'ri son chiqadi.
 */
export function useCountdown(seconds: number) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    const end = Date.now() + seconds * 1000;
    const tick = () => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [seconds]);
  return left;
}
