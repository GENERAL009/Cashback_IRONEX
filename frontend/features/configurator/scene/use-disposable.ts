import { type DependencyList, useEffect, useMemo } from "react";

/** three.js obyektini yaratadi, o'zgarganda video xotiradan o'chiradi */
export function useDisposable<T extends { dispose: () => void }>(create: () => T, deps: DependencyList): T {
  const value = useMemo(create, deps);
  useEffect(() => () => value.dispose(), [value]);
  return value;
}
