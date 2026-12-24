import { LevelBadge } from "@/components/brand/level";
import { NumberCell, RateCell } from "@/components/ui/number-input";
import { PRODUCTS } from "@/lib/domain/labels";
import { MAX_RATE_BPS } from "@/lib/domain/rules";
import type { Gift, Level, LevelKey, ProductKey } from "@/lib/domain/types";
import { formatRate } from "@/lib/format";

const SHORT: Record<ProductKey, string> = { profnastil: "Profnastil", rezka: "Rezka", gibka: "Gibka", stellaj: "Stellaj" };
const PRODUCT_KEYS = Object.keys(PRODUCTS) as ProductKey[];
const tooHigh = (rate: number | null) => rate !== null && rate > MAX_RATE_BPS;

type Props = { levels: Level[]; gifts: Gift[]; onChange: (key: LevelKey, changes: Partial<Level>) => void };

export function LevelTable({ levels, gifts, onChange }: Props) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[49rem] text-left">
        <thead>
          <tr className="border-b border-line text-small text-muted">
            <th scope="col" className="h-11 pl-4 font-medium sm:pl-5">Daraja</th>
            <th scope="col" className="px-1 font-medium">Kerakli ball</th>
            <th scope="col" className="px-1 font-medium">Asosiy foiz</th>
            {PRODUCT_KEYS.map((key) => <th key={key} scope="col" className="px-1 font-medium">{SHORT[key]}</th>)}
            <th scope="col" className="pl-1 pr-4 font-medium sm:pr-5">Sovg'a</th>
          </tr>
        </thead>
        <tbody>
          {levels.map((level, index) => (
            <tr key={level.key} className="h-17 border-b border-line/70 last:border-0">
              <th scope="row" className="pl-4 pr-2 font-semibold sm:pl-5"><LevelBadge level={level.key} /></th>
              <td className="px-1">
                <NumberCell
                  label={`${level.name}: kerakli ball`}
                  value={level.minBall}
                  disabled={index === 0}
                  invalid={index > 0 && level.minBall <= levels[index - 1].minBall}
                  onChange={(minBall) => onChange(level.key, { minBall: minBall ?? 0 })}
                />
              </td>
              <td className="px-1">
                <RateCell label={`${level.name}: asosiy foiz`} value={level.rateBps} invalid={tooHigh(level.rateBps)} onChange={(rate) => onChange(level.key, { rateBps: rate ?? 0 })} className="text-right font-semibold" />
              </td>
              {PRODUCT_KEYS.map((product) => (
                <td key={product} className="px-1">
                  <RateCell
                    label={`${level.name}: ${PRODUCTS[product]} foizi`}
                    placeholder={formatRate(level.rateBps).replace("%", "")}
                    value={level.productRates[product]}
                    invalid={tooHigh(level.productRates[product])}
                    onChange={(rate) => onChange(level.key, { productRates: { ...level.productRates, [product]: rate } })}
                  />
                </td>
              ))}
              <td className="w-36 pl-1 pr-4 sm:pr-5">
                <select
                  aria-label={`${level.name}: bosqich sovg'asi`}
                  value={level.giftId ?? ""}
                  onChange={(event) => onChange(level.key, { giftId: event.target.value || null })}
                  className="min-h-11 w-full truncate rounded-md border border-line bg-surface px-2 hover:border-line-strong focus:border-gold focus:outline-none"
                >
                  <option value="">Yo'q</option>
                  {gifts.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
