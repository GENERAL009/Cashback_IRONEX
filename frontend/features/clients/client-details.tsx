import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { CoinAmount } from "@/components/brand/coin";
import { DetailList } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { StatusBadge } from "@/components/ui/status-badge";
import { cn } from "@/lib/cn";
import { CLIENT_STATUS, PAYMENT_STATUS, PRODUCTS } from "@/lib/domain/labels";
import type { ClientStatus } from "@/lib/domain/types";
import { formatDate, formatNumber, formatPhone } from "@/lib/format";
import type { MyClient } from "./use-my-clients";

const STEPS: ClientStatus[] = ["new", "contacted", "ordered", "completed"];

function OrderTracking({ status }: { status: ClientStatus }) {
  const current = STEPS.indexOf(status);
  return (
    <ol className="space-y-0">
      {STEPS.map((step, index) => {
        const done = index <= current;
        return (
          <li key={step} className="relative flex min-h-11 items-start gap-3" aria-current={index === current ? "step" : undefined}>
            {index < STEPS.length - 1 && <span className={cn("absolute left-3 top-6 h-5 w-px", index < current ? "bg-gold" : "bg-line-strong")} aria-hidden />}
            <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border", done ? "border-gold bg-gold text-on-gold" : "border-line-strong")}>
              {done && <Check className="size-3.5" aria-hidden />}
            </span>
            <span className={cn(!done && "text-muted", index === current && "font-semibold")}>{CLIENT_STATUS[step].text}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function ClientDetails({ item, onClose }: { item: MyClient | undefined; onClose: () => void }) {
  if (!item) return null;
  const { client, order, coins } = item;
  return (
    <Modal open onClose={onClose} title={client.name}>
      <div className="space-y-6">
        {client.status === "lost"
          ? <StatusBadge tone="error">{CLIENT_STATUS.lost.text}</StatusBadge>
          : <OrderTracking status={client.status} />}
        <DetailList
          items={[
            ["Telefon", <span key="phone" className="num">{formatPhone(client.phone)}</span>],
            ["Mahsulot", PRODUCTS[client.product]],
            ["Yozdirilgan", <span key="date" className="num">{formatDate(client.createdAt)}</span>],
            ...(client.note ? [["Izoh", client.note] as [string, string]] : []),
            ...(order
              ? ([
                  ["Zakaz", order.number],
                  ["Summa", <span key="sum" className="num">{formatNumber(order.amount)} so'm</span>],
                  ["To'lov", <StatusBadge key="pay" tone={PAYMENT_STATUS[order.payment].tone}>{PAYMENT_STATUS[order.payment].text}</StatusBadge>],
                  [order.status === "completed" ? "Cashback" : "Kutilayotgan cashback", <CoinAmount key="coin" amount={coins} />],
                ] as [string, ReactNode][])
              : []),
          ]}
        />
      </div>
    </Modal>
  );
}
