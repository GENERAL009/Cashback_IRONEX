import { CoinIcon } from "@/components/brand/coin";
import { StatusBadge } from "@/components/ui/status-badge";
import { CLIENT_STATUS, PRODUCTS } from "@/lib/domain/labels";
import type { Client } from "@/lib/domain/types";
import { formatSigned, initials } from "@/lib/format";

export function ClientRow({ client, coins, onOpen }: { client: Client; coins: number; onOpen: () => void }) {
  const status = CLIENT_STATUS[client.status];
  return (
    <button type="button" onClick={onOpen} className="flex min-h-18 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface/60 sm:px-5">
      <span className="grid size-10 shrink-0 place-items-center rounded-full border border-line-strong bg-surface text-small font-bold" aria-hidden>{initials(client.name)}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{client.name}</span>
        <span className="block text-small text-muted">{PRODUCTS[client.product]}</span>
      </span>
      <span className="flex flex-col items-end gap-1.5">
        <StatusBadge tone={status.tone}>{status.text}</StatusBadge>
        {client.status === "completed" && coins > 0 && (
          <span className="num inline-flex items-center gap-1.5 font-semibold text-gold-light"><CoinIcon size={16} />{formatSigned(coins)}</span>
        )}
      </span>
    </button>
  );
}
