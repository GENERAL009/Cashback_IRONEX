import { X } from "lucide-react";
import { IconButton } from "@/components/ui/button";
import type { Category } from "@/lib/api/types";
import { coinsFromSale } from "@/lib/domain/rules";
import { formatNumber } from "@/lib/format";
import { UstaPicker } from "./usta-picker";

export type OrderUsta = { id: string; name: string };

type Line = { categoryId: string; amount: number | null };

/** Zakaz uchun ustaga qancha coin beriladi. Server ham har qatorni alohida, pastga yaxlitlab hisoblaydi. */
export const coinsOf = (lines: Line[], categories: Category[]) =>
  lines.reduce((sum, { categoryId, amount }) => sum + coinsFromSale(amount ?? 0, categories.find(({ id }) => id === categoryId)?.cashback_bps ?? 0), 0);

/** Zakaz kimning mijoziniki: coin shu ustaga beriladi */
export function OrderUstaField({ usta, coins, disabled, onChange }: { usta: OrderUsta | null; coins: number; disabled?: boolean; onChange: (usta: OrderUsta | null) => void }) {
  if (!usta) return <UstaPicker optional onPick={({ id, first_name, last_name }) => onChange({ id, name: `${first_name} ${last_name}` })} />;
  return (
    <section aria-label="Usta" className="flex items-center gap-3 rounded-md border border-gold/45 bg-gold/8 py-2 pl-3.5 pr-1">
      <div className="min-w-0 flex-1">
        <p className="truncate"><span className="text-muted">Usta: </span><strong className="font-semibold">{usta.name}</strong></p>
        <p className="text-small text-muted">
          {coins > 0
            ? <>To'liq to'lanib, bajarilgach <span className="num text-gold-light">{formatNumber(coins)}</span> coin oladi</>
            : "Coin berilmaydi: mahsulot foizi 0% yoki summa yozilmagan"}
        </p>
      </div>
      <IconButton label="Ustani olib tashlash" className="text-muted" disabled={disabled} onClick={() => onChange(null)}><X className="size-4.5" /></IconButton>
    </section>
  );
}
