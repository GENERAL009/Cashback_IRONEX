import { cn } from "@/lib/cn";
import { METALS } from "@/lib/domain/metals";
import type { LevelKey } from "@/lib/domain/types";
import { initials } from "@/lib/format";

/** Ism bosh harflari, bosqich metalidagi halqa ichida. O'lcham va matn kattaligi `className` bilan beriladi. */
export function Avatar({ name, level, className = "size-10 text-small" }: { name: string; level?: LevelKey; className?: string }) {
  const metal = level && METALS[level];
  return (
    <span
      aria-hidden
      className={cn("grid shrink-0 place-items-center rounded-full bg-line-strong p-0.5 font-bold", className)}
      style={metal && { background: `linear-gradient(145deg, ${metal.light}, ${metal.dark})` }}
    >
      <span className="grid size-full place-items-center rounded-full bg-surface">{initials(name)}</span>
    </span>
  );
}
