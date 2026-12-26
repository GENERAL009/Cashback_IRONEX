import { CoinIcon } from "@/components/brand/coin";
import { StatusBadge } from "@/components/ui/status-badge";
import type { Lead } from "@/lib/api/types";
import { LEAD_STATUS } from "@/lib/domain/labels";
import { formatDate, formatSigned, initials } from "@/lib/format";

export function ClientRow({ lead, onOpen }: { lead: Lead; onOpen: () => void }) {
  const coins = lead.order?.cashback_amount;
  return (
    <button type="button" onClick={onOpen} className="flex min-h-18 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface/60 sm:px-5">
      <span className="grid size-10 shrink-0 place-items-center rounded-full border border-line-strong bg-surface text-small font-bold" aria-hidden>{initials(lead.client_name)}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{lead.client_name}</span>
        <span className="num block text-small text-muted">{lead.category_name ?? formatDate(lead.created_at)}</span>
      </span>
      <span className="flex flex-col items-end gap-1.5">
        <StatusBadge {...LEAD_STATUS[lead.status]} />
        {lead.status === "completed" && coins && (
          <span className="num inline-flex items-center gap-1.5 font-semibold text-gold-light"><CoinIcon size={16} />{formatSigned(coins)}</span>
        )}
      </span>
    </button>
  );
}
