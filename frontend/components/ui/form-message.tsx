import type { ReactNode } from "react";

/** Butun formaga tegishli xato, masalan server rad etganda */
export function FormError({ children }: { children: ReactNode }) {
  return <div role="alert" className="rounded-md border border-error/45 bg-error/10 px-4 py-3 text-error">{children}</div>;
}

/** Xato emas, lekin odam bilishi kerak: masalan, ariza hali ko'rilmoqda */
export function FormNotice({ children }: { children: ReactNode }) {
  return <div role="status" className="rounded-md border border-gold/45 bg-gold/8 px-4 py-3">{children}</div>;
}
