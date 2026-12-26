import { BadgePercent, Gift, HandCoins, LifeBuoy, type LucideIcon, PencilLine, RotateCcw, Ticket, Trophy, Undo2 } from "lucide-react";
import type { CoinEntry, CoinKind } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { formatDate, formatSigned } from "@/lib/format";

const KINDS: Record<CoinKind, { icon: LucideIcon; label: string }> = {
  grant: { icon: HandCoins, label: "IRONEX berdi" },
  cashback: { icon: BadgePercent, label: "Cashback" },
  cashback_reversal: { icon: Undo2, label: "Qaytarilgan zakaz" },
  promo: { icon: Ticket, label: "Promokod" },
  roulette: { icon: LifeBuoy, label: "Ruletka" },
  gift_purchase: { icon: Gift, label: "Sovg'aga almashtirildi" },
  gift_refund: { icon: RotateCcw, label: "Coin qaytdi" },
  leaderboard: { icon: Trophy, label: "Reyting mukofoti" },
  adjustment: { icon: PencilLine, label: "Tuzatish" },
};

export function TransactionList({ transactions }: { transactions: CoinEntry[] }) {
  return (
    <ul className="divide-y divide-line">
      {transactions.map((entry) => {
        const { icon: Icon, label } = KINDS[entry.kind];
        // Izohda sabab turadi: nima uchun berilgani yoki nimaga almashtirilgani
        const title = entry.comment || label;
        return (
          <li key={entry.id} className="flex min-h-16 items-center gap-3 px-4 py-2.5 sm:px-5">
            <Icon className="size-5 shrink-0 text-gold" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{title}</p>
              <p className="text-small text-muted">{title !== label && `${label}, `}<span className="num">{formatDate(entry.created_at)}</span></p>
            </div>
            <span className={cn("num font-semibold", entry.amount > 0 ? "text-success" : "text-ink")}>{formatSigned(entry.amount)}</span>
          </li>
        );
      })}
    </ul>
  );
}
