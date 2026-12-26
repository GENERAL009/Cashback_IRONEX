import type { ReactNode } from "react";

/**
 * Jadval ustidagi qidiruv va filtrlar. Telefonda qidiruv to'liq qatorda, filtrlar ikkitadan turadi.
 * Tor kartada uchta filtr qidiruv yoniga sig'maydi: birontasi yolg'iz tushib qolmasin, hammasi ikkinchi qatorga o'tadi.
 */
export function Toolbar({ children }: { children: ReactNode }) {
  return (
    <div className="@container border-b border-line">
      <div className="grid grid-cols-2 items-center gap-2.5 p-3 sm:flex sm:flex-wrap sm:gap-3 sm:px-5 sm:py-4 @max-4xl:has-[>:nth-child(4)]:*:first:basis-full">{children}</div>
    </div>
  );
}
