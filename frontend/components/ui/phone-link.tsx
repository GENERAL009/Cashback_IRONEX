"use client";

import { formatPhone } from "@/lib/format";

/** Operator raqamni bosib qo'ng'iroq qila oladi */
export function PhoneLink({ phone }: { phone: string }) {
  return (
    <a href={`tel:${phone}`} className="num underline-offset-4 hover:text-gold-light hover:underline">
      {formatPhone(phone)}
    </a>
  );
}
