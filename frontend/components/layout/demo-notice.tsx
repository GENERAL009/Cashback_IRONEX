"use client";

import { FlaskConical } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { resetDemo } from "@/lib/demo/store";

/** Namuna amallar haqiqiy tranzaksiya deb tushunilmasligi uchun doim ko'rinib turadi */
export function DemoNotice() {
  const toast = useToast();
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 border-b border-line bg-card px-4 text-small text-muted">
      <span className="inline-flex items-center gap-2 py-1.5">
        <FlaskConical className="size-3.5 shrink-0 text-gold" aria-hidden />
        Namuna ma'lumotlar, serverga yozilmaydi
      </span>
      <button
        type="button"
        className="min-h-8 font-medium text-gold-light underline-offset-4 hover:underline"
        onClick={() => {
          resetDemo();
          toast("Namuna boshlang'ich holatga qaytdi");
        }}
      >
        Boshidan
      </button>
    </div>
  );
}
