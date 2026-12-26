import { LevelBadge } from "@/components/brand/level";
import { NumberCell } from "@/components/ui/number-input";
import type { StaffLevel } from "@/lib/api/types";

type Props = { levels: StaffLevel[]; disabled: boolean; onChange: (id: string, minCoins: number) => void };

export function LevelTable({ levels, disabled, onChange }: Props) {
  return (
    <table className="w-full text-left">
      <thead>
        <tr className="border-b border-line text-small text-muted">
          <th scope="col" className="h-11 pl-4 font-medium sm:pl-5">Daraja</th>
          <th scope="col" className="px-1 font-medium">Kerakli coin</th>
          <th scope="col" className="pl-1 pr-4 text-right font-medium sm:pr-5">Hozir ustalar</th>
        </tr>
      </thead>
      <tbody>
        {levels.map((level, index) => (
          <tr key={level.id} className="h-17 border-b border-line/70 last:border-0">
            <th scope="row" className="pl-4 pr-2 font-semibold sm:pl-5"><LevelBadge name={level.name} color={level.color} /></th>
            <td className="px-1">
              <NumberCell
                label={`${level.name}: kerakli coin`}
                value={level.min_coins}
                disabled={disabled || index === 0}
                invalid={index > 0 && level.min_coins <= levels[index - 1].min_coins}
                onChange={(coins) => onChange(level.id, coins ?? 0)}
                className="max-w-48 text-right font-semibold"
              />
            </td>
            <td className="num pl-1 pr-4 text-right sm:pr-5">{level.usta_count}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
