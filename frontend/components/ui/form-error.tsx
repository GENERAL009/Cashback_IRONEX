import type { ReactNode } from "react";

/** Butun formaga tegishli xato, masalan server rad etganda */
export function FormError({ children }: { children: ReactNode }) {
  return <p role="alert" className="rounded-md border border-error/45 bg-error/10 px-4 py-3 text-error">{children}</p>;
}
