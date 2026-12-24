import { BadgePercent, Gift, LifeBuoy, type LucideIcon, RotateCcw, Ticket } from "lucide-react";
import { cn } from "@/lib/cn";
import type { Transaction } from "@/lib/domain/types";
import { formatDate, formatSigned } from "@/lib/format";

const KINDS: Record<Transaction["kind"], { icon: LucideIcon; label: string }> = {
  cashback: { icon: BadgePercent, label: "Cashback" },
  promo: { icon: Ticket, label: "Promokod" },
  roulette: { icon: LifeBuoy, label: "Ruletka" },
  gift_purchase: { icon: Gift, label: "Sovg'aga almashtirildi" },
  gift_refund: { icon: RotateCcw, label: "Coin qaytdi" },
};

export function TransactionList({ transactions }: { transactions: Transaction[] }) {
  return (
    <ul className="divide-y divide-line">
      {transactions.map(({ id, kind, title, amount, createdAt }) => {
        const { icon: Icon, label } = KINDS[kind];
        return (
          <li key={id} className="flex min-h-16 items-center gap-3 px-4 py-2.5 sm:px-5">
            <Icon className="size-5 shrink-0 text-gold" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{title}</p>
              <p className="text-small text-muted">{label}, <span className="num">{formatDate(createdAt)}</span></p>
            </div>
            <span className={cn("num font-semibold", amount > 0 ? "text-success" : "text-ink")}>{formatSigned(amount)}</span>
          </li>
        );
      })}
    </ul>
  );
}
