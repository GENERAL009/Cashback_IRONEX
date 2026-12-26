import { CircleAlert, Inbox, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Button } from "./button";

export function EmptyState({ icon: Icon = Inbox, title, text, action }: { icon?: LucideIcon; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      <Icon className="size-8 text-gold" aria-hidden />
      <p className="text-h3 font-semibold">{title}</p>
      {text && <p className="max-w-sm text-muted">{text}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function ErrorState({ title, text, onRetry }: { title: string; text?: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      <CircleAlert className="size-8 text-error" aria-hidden />
      <p className="text-h3 font-semibold">{title}</p>
      {text && <p className="max-w-sm text-muted">{text}</p>}
      <Button variant="secondary" className="mt-3" onClick={onRetry}>Qayta urinish</Button>
    </div>
  );
}

export function SkeletonLoader({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn("animate-shimmer rounded-md bg-linear-to-r from-card via-surface to-card bg-[length:200%_100%]", className)}
    />
  );
}

/** Ro'yxat va jadval o'rnida turadigan qatorlar */
export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Yuklanmoqda" className="space-y-3 p-4 sm:p-5">
      {Array.from({ length: rows }, (_, index) => <SkeletonLoader key={index} className="h-10" />)}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div role="status" aria-label="Yuklanmoqda" className="space-y-4">
      <SkeletonLoader className="h-9 w-48" />
      <SkeletonLoader className="h-40" />
      <SkeletonLoader className="h-64" />
    </div>
  );
}
