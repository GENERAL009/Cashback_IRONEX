"use client";

import { Check } from "lucide-react";
import { useId } from "react";
import { Toggle } from "@/components/ui/field";
import { NumberInput } from "@/components/ui/number-input";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { COLORS, colorOf, type PartConfig, type PartKey, PROFILES, type ProfileKey } from "./catalog";

const SECTIONS: Record<ProfileKey, string> = {
  trapetsiya: "M1 15H9L12 5H20L23 15H31L34 5H42L45 15H53L56 5H64L67 15H75",
  tolqin: "M1 10C5 3 9 3 13 10S21 17 25 10 33 3 38 10 46 17 50 10 58 3 63 10 71 17 75 10",
  cherepitsa: "M1 15C3 6 13 6 15 15M15 15C17 6 27 6 29 15M29 15C31 6 41 6 43 15M43 15C45 6 55 6 57 15M57 15C59 6 73 6 75 15M1 5H75",
};

type Props = { part: PartKey; config: PartConfig; onChange: (changes: Partial<PartConfig>) => void };

export function PartOptions({ part, config, onChange }: Props) {
  const id = useId();
  const profiles = (Object.keys(PROFILES) as ProfileKey[]).filter((key) => PROFILES[key].parts.includes(part));
  const color = colorOf(config.ral);

  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="mb-2.5 flex w-full items-baseline justify-between gap-3">
          <span className="font-semibold">Rang</span>
          <span className="text-small text-muted">{color.ral}, {color.name}</span>
        </legend>
        <div className="grid grid-cols-5 gap-2.5">
          {COLORS.map(({ ral, name, hex }) => (
            <label key={ral} title={`${ral}, ${name}`} className="relative cursor-pointer">
              <input type="radio" name={`${id}-color`} checked={config.ral === ral} onChange={() => onChange({ ral })} aria-label={`${ral}, ${name}`} className="peer sr-only" />
              <span
                className="grid h-12 place-items-center rounded-md border border-line-strong ring-gold ring-offset-2 ring-offset-card transition-shadow peer-checked:ring-2 peer-focus-visible:ring-2"
                style={{ backgroundColor: hex }}
              >
                {config.ral === ral && <Check className="size-5 rounded-full bg-black/70 p-0.5 text-gold-light" aria-hidden />}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2.5 font-semibold">Profil turi</legend>
        <div className="space-y-2">
          {profiles.map((key) => (
            <label key={key} className={cn("flex min-h-13 cursor-pointer items-center gap-4 rounded-md border px-4 transition-colors has-focus-visible:border-gold", config.profile === key ? "border-gold bg-gold/8" : "border-line hover:border-line-strong")}>
              <input type="radio" name={`${id}-profile`} checked={config.profile === key} onChange={() => onChange({ profile: key })} className="sr-only" />
              <svg viewBox="0 0 76 20" className={cn("w-16 shrink-0", config.profile === key ? "text-gold" : "text-muted")} aria-hidden><path d={SECTIONS[key]} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
              <span className="flex-1 font-medium">{PROFILES[key].name}</span>
              <span className="num text-small text-muted">{formatNumber(PROFILES[key].price)} / m²</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-[1fr_auto] items-end gap-5">
        <NumberInput label="Yuzasi, m²" value={config.area} onChange={(area) => onChange({ area })} />
        <Toggle label="Narxga qo'shish" checked={config.included} onChange={(included) => onChange({ included })} />
      </div>
    </div>
  );
}
