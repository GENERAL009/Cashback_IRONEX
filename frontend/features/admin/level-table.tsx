import { LevelBadge } from "@/components/brand/level";
import { CompactSelect } from "@/components/ui/compact-select";
import { NumberCell, RateCell } from "@/components/ui/number-input";
import { formatRate } from "@/lib/format";
import type { LevelDraft } from "./level-settings";
import { toOptions, useCategories, useGifts } from "./lists";

type Props = { levels: LevelDraft[]; maxRateBps: number; disabled: boolean; onChange: (id: string, changes: Partial<LevelDraft>) => void };

export function LevelTable({ levels, maxRateBps, disabled, onChange }: Props) {
  const categories = useCategories();
  const gifts = useGifts();
  const tooHigh = (rate: number | null) => rate !== null && rate > maxRateBps;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[44.5rem] text-left">
        <thead>
          <tr className="border-b border-line text-small text-muted">
            <th scope="col" className="h-11 pl-4 font-medium sm:pl-5">Daraja</th>
            <th scope="col" className="px-1 font-medium">Kerakli ball</th>
            <th scope="col" className="px-1 font-medium">Asosiy foiz</th>
            {categories.map(({ id, name }) => <th key={id} scope="col" className="px-1 font-medium">{name}</th>)}
            <th scope="col" className="pl-1 pr-4 font-medium sm:pr-5">Sovg'a</th>
          </tr>
        </thead>
        <tbody>
          {levels.map((level, index) => (
            <tr key={level.id} className="h-17 border-b border-line/70 last:border-0">
              <th scope="row" className="pl-4 pr-2 font-semibold sm:pl-5"><LevelBadge name={level.name} color={level.color} /></th>
              <td className="px-1">
                <NumberCell
                  label={`${level.name}: kerakli ball`}
                  value={level.min_ball}
                  disabled={disabled || index === 0}
                  invalid={index > 0 && level.min_ball <= levels[index - 1].min_ball}
                  onChange={(ball) => onChange(level.id, { min_ball: ball ?? 0 })}
                  className="min-w-20 text-right"
                />
              </td>
              <td className="px-1">
                <RateCell label={`${level.name}: asosiy foiz`} value={level.rate_bps} disabled={disabled} invalid={level.rate_bps === null || tooHigh(level.rate_bps)} onChange={(rate_bps) => onChange(level.id, { rate_bps })} className="text-right font-semibold" />
              </td>
              {categories.map(({ id, name }) => (
                <td key={id} className="px-1">
                  <RateCell
                    label={`${level.name}: ${name} foizi`}
                    placeholder={formatRate(level.rate_bps ?? 0).replace("%", "")}
                    value={level.category_rates[id] ?? null}
                    disabled={disabled}
                    invalid={tooHigh(level.category_rates[id] ?? null)}
                    onChange={(rate) => onChange(level.id, { category_rates: { ...level.category_rates, [id]: rate } })}
                  />
                </td>
              ))}
              <td className="w-36 pl-1 pr-4 sm:pr-5">
                <CompactSelect
                  label={`${level.name}: bosqich sovg'asi`}
                  value={level.gift_ids[0] ?? ""}
                  options={toOptions(gifts)}
                  emptyLabel="Yo'q"
                  disabled={disabled}
                  onChange={(id) => onChange(level.id, { gift_ids: id ? [id] : [] })}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
