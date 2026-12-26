import { cn } from "@/lib/cn";
import { metalOf } from "@/lib/domain/metals";
import { initials } from "@/lib/format";

/** Ism bosh harflari, bosqich metalidagi halqa ichida. O'lcham va matn kattaligi `className` bilan beriladi. */
export function Avatar({ name, level, className = "size-10 text-small" }: { name: string; level?: string; className?: string }) {
  const metal = level ? metalOf(level) : null;
  return (
    <span
      aria-hidden
      className={cn("grid shrink-0 place-items-center rounded-full bg-line-strong p-0.5 font-bold", className)}
      style={metal ? { background: `linear-gradient(145deg, ${metal.light}, ${metal.dark})` } : undefined}
    >
      <span className="grid size-full place-items-center rounded-full bg-surface">{initials(name)}</span>
    </span>
  );
}
