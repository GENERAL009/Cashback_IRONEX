import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import { cn } from "@/lib/cn";

/** Kun boshidagi o'ringa nisbatan. Bugun qo'shilgan ustada solishtiradigan o'rin yo'q. */
export function RankChange({ rank, previous, className }: { rank: number; previous: number | null; className?: string }) {
  const change = previous === null ? 0 : previous - rank;
  if (change === 0) return <Minus className={cn("inline-block size-4 text-muted", className)} aria-label="O'zgarmadi" />;
  const up = change > 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span className={cn("num inline-flex items-center gap-1 text-small font-medium", up ? "text-success" : "text-error", className)}>
      <Icon className="size-4" aria-hidden />
      <span className="sr-only">{up ? "Ko'tarildi:" : "Tushdi:"}</span>
      {Math.abs(change)}
    </span>
  );
}
