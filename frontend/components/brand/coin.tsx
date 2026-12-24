import Image from "next/image";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";

export function CoinIcon({ size = 20, className }: { size?: number; className?: string }) {
  return <Image src="/images/coin.webp" alt="" width={size} height={size} className={cn("shrink-0", className)} />;
}

/** Tanga va miqdor bir qatorda */
export function CoinAmount({ amount, className }: { amount: number; className?: string }) {
  return (
    <span className={cn("num inline-flex items-center gap-1.5 align-middle font-semibold", className)}>
      <CoinIcon size={18} />
      {formatNumber(amount)}
      <span className="sr-only">coin</span>
    </span>
  );
}

/** Asosiy balans: sahifadagi eng katta raqam */
export function CoinBalance({ balance, pending }: { balance: number; pending: number }) {
  return (
    <div className="flex items-center gap-4 sm:gap-6">
      <Image src="/images/coin.webp" alt="" width={128} height={128} preload className="size-19 shrink-0 sm:size-28" />
      <div className="min-w-0">
        <p className="text-small font-medium text-muted">Coin balansingiz</p>
        <p className="figure text-[2.4rem] font-extrabold leading-none tracking-tight min-[380px]:text-[2.7rem] sm:text-6xl">
          {formatNumber(balance)}
        </p>
        <p className="mt-2 text-muted">Kutilmoqda: <span className="num font-semibold text-ink">{formatNumber(pending)}</span></p>
      </div>
    </div>
  );
}
