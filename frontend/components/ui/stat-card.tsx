import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/cn";

export function StatCard({ icon: Icon, label, value, note, href }: {
  icon: LucideIcon; label: string; value: string; note?: string; href?: string;
}) {
  const body = (
    <>
      <span className="hidden size-12 shrink-0 place-items-center rounded-md border border-gold/35 bg-gold/10 text-gold @min-[13rem]:grid">
        <Icon className="size-5.5" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block text-muted">{label}</span>
        <span className="figure block text-h2 font-bold">{value}</span>
        {note && <span className="block text-small text-muted">{note}</span>}
      </span>
    </>
  );
  // Tor kartada (telefonda yonma-yon ikkita) belgi yashirinadi, son sig'sin
  const className = "@container panel flex items-center gap-4 p-4 sm:p-5";
  return href
    ? <Link href={href} className={cn(className, "transition-colors hover:border-gold/60")}>{body}</Link>
    : <div className={className}>{body}</div>;
}
