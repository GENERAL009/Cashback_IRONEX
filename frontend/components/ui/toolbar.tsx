import type { ReactNode } from "react";

/** Jadval ustidagi qidiruv va filtrlar. Telefonda qidiruv to'liq qatorda, filtrlar ikkitadan turadi. */
export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 items-center gap-2.5 border-b border-line p-3 sm:flex sm:flex-wrap sm:gap-3 sm:px-5 sm:py-4">{children}</div>;
}
