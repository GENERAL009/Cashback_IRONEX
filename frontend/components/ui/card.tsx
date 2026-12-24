import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** `flush`: ichki bo'shliqsiz, jadval va ro'yxatlar uchun */
export function Card({ title, action, className, bodyClassName, flush, children }: {
  title?: string; action?: ReactNode; className?: string; bodyClassName?: string; flush?: boolean; children: ReactNode;
}) {
  return (
    <section className={cn("panel", className)}>
      {title && (
        <header className="flex min-h-13 items-center justify-between gap-3 border-b border-line px-4 sm:px-5">
          <h2 className="font-semibold">{title}</h2>
          {action}
        </header>
      )}
      <div className={cn(!flush && "p-4 sm:p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

/** Nom va qiymat juftliklari: tafsilot oynalari uchun */
export function DetailList({ items }: { items: [label: string, value: ReactNode][] }) {
  return (
    <dl className="divide-y divide-line">
      {items.map(([label, value]) => (
        <div key={label} className="flex min-h-11 items-center justify-between gap-4 py-2">
          <dt className="text-muted">{label}</dt>
          <dd className="text-right font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
