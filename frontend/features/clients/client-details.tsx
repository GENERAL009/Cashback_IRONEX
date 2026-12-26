import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { CoinAmount } from "@/components/brand/coin";
import { DetailList } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { StatusBadge } from "@/components/ui/status-badge";
import type { Lead, LeadStatus } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { CASHBACK_STATUS, LEAD_STATUS, ORDER_STATUS, PAYMENT_STATUS } from "@/lib/domain/labels";
import { formatDate, formatNumber, formatPhone } from "@/lib/format";

const STEPS: LeadStatus[] = ["new", "contacted", "ordered", "completed"];

function OrderTracking({ status }: { status: LeadStatus }) {
  const current = STEPS.indexOf(status);
  return (
    <ol>
      {STEPS.map((step, index) => {
        const done = index <= current;
        return (
          <li key={step} className="relative flex min-h-11 items-start gap-3" aria-current={index === current ? "step" : undefined}>
            {index < STEPS.length - 1 && <span className={cn("absolute left-3 top-6 h-5 w-px", index < current ? "bg-gold" : "bg-line-strong")} aria-hidden />}
            <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border", done ? "border-gold bg-gold text-on-gold" : "border-line-strong")}>
              {done && <Check className="size-3.5" aria-hidden />}
            </span>
            <span className={cn(!done && "text-muted", index === current && "font-semibold")}>{LEAD_STATUS[step].text}</span>
          </li>
        );
      })}
    </ol>
  );
}

function orderItems(order: NonNullable<Lead["order"]>): [string, ReactNode][] {
  return [
    ["Zakaz", <span key="number" className="num">{order.number}</span>],
    ["Zakaz holati", <StatusBadge key="status" {...ORDER_STATUS[order.status]} />],
    ["Summa", <span key="amount" className="num">{formatNumber(order.total_amount)} so'm</span>],
    ["To'lov", <StatusBadge key="payment" {...PAYMENT_STATUS[order.payment_status]} />],
    ["Cashback", order.cashback_amount !== null && order.cashback_status
      ? <span key="cashback" className="inline-flex flex-wrap items-center justify-end gap-2"><CoinAmount amount={order.cashback_amount} /><span className="text-small text-muted">{CASHBACK_STATUS[order.cashback_status].text}</span></span>
      : <span key="cashback" className="text-muted">Zakaz bajarilib, to'langach yoziladi</span>],
  ];
}

export function ClientDetails({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} title={lead.client_name}>
      <div className="space-y-6">
        {lead.status === "lost"
          ? <StatusBadge {...LEAD_STATUS.lost} />
          : <OrderTracking status={lead.status} />}
        <DetailList
          items={[
            ["Telefon", <span key="phone" className="num">{formatPhone(lead.client_phone)}</span>],
            ["Mahsulot", lead.category_name ?? "Tanlanmagan"],
            ["Yozdirilgan", <span key="date" className="num">{formatDate(lead.created_at)}</span>],
            ...(lead.note ? [["Izoh", lead.note] as [string, string]] : []),
            ...(lead.order ? orderItems(lead.order) : []),
          ]}
        />
      </div>
    </Modal>
  );
}
