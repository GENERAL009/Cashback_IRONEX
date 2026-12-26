import { Trash2 } from "lucide-react";
import { IconButton } from "@/components/ui/button";
import { CompactSelect } from "@/components/ui/compact-select";
import { NumberCell, RateCell } from "@/components/ui/number-input";
import { cn } from "@/lib/cn";
import type { PrizeType, StaffGift } from "@/lib/api/types";
import { optionsOf, PRIZE_TYPE } from "@/lib/domain/labels";
import { FULL_WEIGHT } from "@/lib/domain/rules";
import { formatRate } from "@/lib/format";
import { toOptions } from "./lists";

/** Tahrirlanayotgan sektor. `weight`: 10 000 dan ulush, `remaining` null bo'lsa cheksiz */
export type PrizeRow = { prize_type: PrizeType; value: number; gift_id: string | null; weight: number; remaining: number | null };

/** Bitta sektor to'liq aylana bo'lib qoladi */
const MIN_ROWS = 2;
const TYPES = optionsOf(PRIZE_TYPE);

function PrizeCell({ row, index, gifts, disabled, onChange }: { row: PrizeRow; index: number; gifts: StaffGift[]; disabled: boolean; onChange: (changes: Partial<PrizeRow>) => void }) {
  const name = `${index + 1}-sovrin`;
  return (
    <span className="flex min-w-26 flex-wrap items-center gap-2 py-1.5 sm:flex-nowrap">
      <CompactSelect
        label={`${name}: turi`}
        value={row.prize_type}
        options={TYPES}
        disabled={disabled}
        onChange={(type) => onChange({ prize_type: type as PrizeType, gift_id: null, value: type === "spin" ? 1 : 0 })}
        className="w-full sm:w-26"
      />
      {row.prize_type === "gift" ? (
        <CompactSelect
          label={`${name}: sovg'a`}
          value={row.gift_id ?? ""}
          options={toOptions(gifts)}
          emptyLabel="Tanlang"
          disabled={disabled}
          invalid={!row.gift_id}
          // O'rtacha narx hisobi uchun sovg'aning do'kondagi narxi olinadi
          onChange={(id) => onChange({ gift_id: id || null, value: gifts.find((gift) => gift.id === id)?.coin_price ?? 0 })}
          className="w-full sm:w-32"
        />
      ) : <NumberCell label={`${name}: miqdori`} value={row.value || null} disabled={disabled} invalid={row.value < 1} onChange={(value) => onChange({ value: value ?? 0 })} className="text-right sm:w-32" />}
    </span>
  );
}

export function RoulettePrizes({ rows, gifts, disabled, onChange }: { rows: PrizeRow[]; gifts: StaffGift[]; disabled: boolean; onChange: (rows: PrizeRow[]) => void }) {
  const total = rows.reduce((sum, { weight }) => sum + weight, 0);
  const change = (index: number, changes: Partial<PrizeRow>) => onChange(rows.with(index, { ...rows[index], ...changes }));
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-line text-small text-muted">
            <th scope="col" className="h-11 pl-3 font-medium sm:pl-5">Sovrin</th>
            <th scope="col" className="px-1 font-medium sm:px-2">Ehtimol</th>
            <th scope="col" className="px-1 font-medium sm:px-2">Qoldiq</th>
            <th scope="col" className="sm:pr-2"><span className="sr-only">Amal</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="border-b border-line/70">
              <td className="pl-3 sm:pl-5"><PrizeCell row={row} index={index} gifts={gifts} disabled={disabled} onChange={(changes) => change(index, changes)} /></td>
              <td className="px-1 sm:px-2"><RateCell label={`${index + 1}-sovrin: ehtimol`} value={row.weight} disabled={disabled} invalid={row.weight > FULL_WEIGHT} onChange={(weight) => change(index, { weight: weight ?? 0 })} className="min-w-18 text-right" /></td>
              <td className="px-1 sm:px-2"><NumberCell label={`${index + 1}-sovrin: qoldiq`} placeholder="Cheksiz" value={row.remaining} disabled={disabled} onChange={(remaining) => change(index, { remaining })} className="min-w-18 text-right" /></td>
              <td className="sm:pr-2">{!disabled && rows.length > MIN_ROWS && <IconButton label={`${index + 1}-sovrinni o'chirish`} className="text-muted" onClick={() => onChange(rows.toSpliced(index, 1))}><Trash2 className="size-4.5" /></IconButton>}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="h-13 font-semibold">
            <td className="pl-3 sm:pl-5">Jami</td>
            <td className="px-1 sm:px-2" aria-live="polite"><span className={cn("num text-h3", total === FULL_WEIGHT ? "text-success" : "text-error")}>{formatRate(total)}</span></td>
            <td colSpan={2} className="px-2 text-small font-normal text-error">{total !== FULL_WEIGHT && "100% bo'lsin"}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
