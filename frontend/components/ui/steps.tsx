import { Check } from "lucide-react";
import { cn } from "@/lib/cn";

/** Jarayon qadamlari. `current`: hozir qaysi qadamda turgani, noldan boshlab */
export function Steps({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex">
      {steps.map((step, index) => {
        const done = index <= current;
        return (
          <li key={step} aria-current={index === current ? "step" : undefined} className="relative flex flex-1 flex-col items-center gap-2 text-center">
            {index > 0 && <span className={cn("absolute right-1/2 top-3.5 h-px w-full", done ? "bg-gold" : "bg-line-strong")} aria-hidden />}
            <span className={cn("z-[1] grid size-7 place-items-center rounded-full border", done ? "border-gold bg-gold text-on-gold" : "border-line-strong bg-black")}>
              {done && <Check className="size-4" aria-hidden />}
            </span>
            <span className={cn("text-[0.75rem] sm:text-small", done ? "text-ink" : "text-muted")}>{step}</span>
          </li>
        );
      })}
    </ol>
  );
}
