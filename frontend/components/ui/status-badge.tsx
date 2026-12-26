import { cn } from "@/lib/cn";
import type { Label, Tone } from "@/lib/domain/labels";

const TONES: Record<Tone, string> = {
  neutral: "border-line-strong bg-surface text-ink",
  gold: "border-gold/50 bg-gold/12 text-gold-light",
  success: "border-success/45 bg-success/12 text-success",
  error: "border-error/45 bg-error/12 text-error",
  info: "border-info/45 bg-info/12 text-info",
};

/** Matn va rang birga keladi: `<StatusBadge {...ORDER_STATUS[order.status]} />` */
export function StatusBadge({ text, tone }: Label) {
  return (
    <span className={cn("inline-flex min-h-6 items-center gap-1.5 whitespace-nowrap rounded-sm border px-2 text-small font-medium", TONES[tone])}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {text}
    </span>
  );
}
