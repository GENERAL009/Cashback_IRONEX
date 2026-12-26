import { Crown } from "lucide-react";
import { CoinAmount } from "@/components/brand/coin";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";
import { METALS } from "@/lib/domain/metals";
import { formatNumber } from "@/lib/format";

type Winner = { rank: number; name: string; coins: number };

/** O'rin bo'yicha metall va balandlik. Tartib: 2, 1, 3. O'lcham ekranga emas, blok kengligiga qarab o'zgaradi. */
const PLACES: { index: number; metal: keyof typeof METALS; height: string }[] = [
  { index: 1, metal: "kumush", height: "h-28 @lg:h-36" },
  { index: 0, metal: "oltin", height: "h-40 @lg:h-52" },
  { index: 2, metal: "bronza", height: "h-22 @lg:h-28" },
];

/** `prizes`: o'rinlar bo'yicha coin mukofoti, sozlamada bo'lsa */
export function Podium({ top, prizes = [] }: { top: Winner[]; prizes?: number[] }) {
  return (
    <div className="@container">
      <ol className="mx-auto flex max-w-2xl items-end" aria-label="Birinchi uch o'rin">
        {PLACES.map(({ index, metal: key, height }) => {
          const item = top[index];
          if (!item) return null;
          const metal = METALS[key];
          const first = index === 0;
          return (
            <li key={key} value={item.rank} className={cn("flex min-w-0 flex-col items-center", first ? "z-10 flex-[1.15]" : "flex-1")}>
              {first && <Crown className="mb-1.5 size-7 fill-gold/25 text-gold" aria-hidden />}
              <Avatar name={item.name} level={key} className={first ? "size-18 text-h3 @lg:size-22" : "size-14 text-body @lg:size-16"} />
              <p className="mt-2 max-w-full truncate px-1 font-semibold">{item.name}</p>
              <p className={cn("num font-extrabold", first ? "text-h2 text-gold-light" : "text-h3")}>{formatNumber(item.coins)}</p>
              {prizes[index] > 0 && <CoinAmount amount={prizes[index]} className="mt-1 text-small text-muted" />}
              <div className="mt-3 w-full">
                {/* Ustki yuza */}
                <div
                  className="h-4 @lg:h-5"
                  style={{
                    background: `linear-gradient(90deg, ${metal.mid}, ${metal.light} 45%, ${metal.mid})`,
                    clipPath: "polygon(9% 0, 91% 0, 100% 100%, 0 100%)",
                  }}
                />
                {/* Old yuza: yuqorida metall, pastga qarab qorayadi */}
                <div
                  className={cn("relative grid place-items-center overflow-hidden", height)}
                  style={{ background: `linear-gradient(180deg, ${metal.mid} 0%, ${metal.dark} 38%, color-mix(in oklab, ${metal.dark} 30%, #0b0a0c) 100%)` }}
                >
                  <span className="absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent_0_13px,rgb(0_0_0/.22)_13px_15px,rgb(255_255_255/.12)_15px_16px)]" aria-hidden />
                  <span className="absolute inset-x-0 top-0 h-px" style={{ background: metal.light }} aria-hidden />
                  <span className={cn("relative font-extrabold leading-none [text-shadow:0_2px_6px_rgb(0_0_0/.55)]", first ? "text-6xl @lg:text-7xl" : "text-4xl @lg:text-5xl")} style={{ color: metal.light }}>
                    {item.rank}
                  </span>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
