import { Lock } from "lucide-react";
import { useId } from "react";
import { cn } from "@/lib/cn";
import { METALS } from "@/lib/domain/metals";
import type { Level, LevelKey } from "@/lib/domain/types";
import { formatRate } from "@/lib/format";

const SHAPE = "M4 20 L12 10 H24 L31 18 L38 8 H51 L58 16 L65 8 H78 L85 18 L92 10 H104 L112 20 V120 Q112 126 106 126 H10 Q4 126 4 120Z";
const RIDGES = [12, 24, 31, 38, 51, 58, 65, 78, 85, 92, 104];

/** Bosqich plastinkasi: yuqori qirrasi profnastil to'lqini */
export function LevelPlate({ level, className }: { level: Pick<Level, "key" | "name" | "rateBps">; className?: string }) {
  const id = useId();
  const metal = METALS[level.key];
  return (
    <svg viewBox="0 0 116 130" className={className} role="img" aria-label={`${level.name}, ${formatRate(level.rateBps)}`}>
      <defs>
        <linearGradient id={`${id}-face`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={metal.light} />
          <stop offset=".5" stopColor={metal.mid} />
          <stop offset="1" stopColor={metal.dark} />
        </linearGradient>
        <linearGradient id={`${id}-fold`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity=".55" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={SHAPE} fill={`url(#${id}-face)`} stroke={metal.light} strokeOpacity=".7" />
      {RIDGES.map((x, index) => (
        <path key={x} d={`M${x} ${index % 3 === 2 ? 18 : 10} L${x + (x - 58) * 0.04} 42`} stroke={index % 2 ? "#fff" : "#000"} strokeOpacity=".28" strokeWidth="1.6" />
      ))}
      <path d="M4 20 L12 10 H24 L31 18 L38 8 H51 L58 16 L65 8 H78 L85 18 L92 10 H104 L112 20 V30 H4Z" fill={`url(#${id}-fold)`} opacity=".35" />
      <rect x="10" y="46" width="96" height="74" rx="4" fill="none" stroke={metal.text} strokeOpacity=".22" />
      <text x="58" y="74" textAnchor="middle" fontSize="19" fontWeight="650" fill={metal.text}>{level.name}</text>
      <text x="58" y="105" textAnchor="middle" fontSize="28" fontWeight="800" fill={metal.text}>{formatRate(level.rateBps)}</text>
    </svg>
  );
}

/** Dumaloq medal. Qulflangan bosqichda belgi o'rnida qulf turadi */
export function LevelMedal({ level, locked, className }: { level: LevelKey; locked?: boolean; className?: string }) {
  const metal = METALS[locked ? "kumush" : level];
  return (
    <span
      className={cn("grid size-12 shrink-0 place-items-center rounded-full p-[3px]", locked && "opacity-60", className)}
      style={{ background: `linear-gradient(145deg, ${metal.light}, ${metal.dark})`, color: metal.text }}
      aria-hidden
    >
      <span className="grid size-full place-items-center rounded-full" style={{ background: `linear-gradient(145deg, ${metal.mid}, ${metal.light} 55%, ${metal.mid})` }}>
        {locked ? <Lock className="size-4.5" /> : (
          <svg viewBox="0 0 120 36" className="w-7"><path d="M0 36 44 4 58 14 47 18 24 36ZM40 36 76 0 120 36H98L76 16 66 25 56 28 50 36Z" fill="currentColor" fillOpacity=".7" /></svg>
        )}
      </span>
    </span>
  );
}

const LEVEL_NAMES: Record<LevelKey, string> = { bronza: "Bronza", kumush: "Kumush", oltin: "Oltin", platina: "Platina" };

/** Jadval va ro'yxatlar uchun ixcham belgi */
export function LevelBadge({ level }: { level: LevelKey }) {
  const metal = METALS[level];
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap align-middle">
      <span className="h-4 w-2 rounded-[2px]" style={{ background: `linear-gradient(145deg, ${metal.light}, ${metal.dark})` }} aria-hidden />
      <span style={{ color: metal.light }}>{LEVEL_NAMES[level]}</span>
    </span>
  );
}
