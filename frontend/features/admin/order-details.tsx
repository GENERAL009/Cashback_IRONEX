"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { CoinAmount } from "@/components/brand/coin";
import { Button } from "@/components/ui/button";
import { DetailList } from "@/components/ui/card";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { PhoneLink } from "@/components/ui/phone-link";
import { StatusBadge } from "@/components/ui/status-badge";
import { cn } from "@/lib/cn";
import { setOrderPayment, setOrderStatus } from "@/lib/demo/actions";
import { ORDER_STATUS, PAYMENT_STATUS, PRODUCTS } from "@/lib/domain/labels";
import { nextOrderStatuses, orderCoins } from "@/lib/domain/rules";
import type { Order, OrderStatus, PaymentStatus } from "@/lib/domain/types";
import { formatDateTime, formatNumber, formatRate } from "@/lib/format";
import { toOptions } from "@/lib/search";
import { useAction } from "@/lib/use-action";

const FLOW: OrderStatus[] = ["draft", "confirmed", "in_production", "completed"];
const ACTIONS: Record<OrderStatus, string> = {
  draft: "",
  confirmed: "Tasdiqlash",
  in_production: "Ishlab chiqarishga berish",
  completed: "Bajarildi deb belgilash",
  cancelled: "Zakazni bekor qilish",
};

function Flow({ status }: { status: OrderStatus }) {
  if (status === "cancelled") return <StatusBadge tone="error">{ORDER_STATUS.cancelled.text}</StatusBadge>;
  const current = FLOW.indexOf(status);
  return (
    <ol className="grid grid-cols-4 gap-1.5">
      {FLOW.map((step, index) => (
        <li key={step} aria-current={index === current ? "step" : undefined} className="text-small">
          <span className={cn("mb-2 block h-1 rounded-full", index <= current ? "bg-gold" : "bg-line-strong")} />
          <span className={cn("flex items-center gap-1", index <= current ? "text-ink" : "text-muted")}>
            {index < current && <Check className="size-3.5 shrink-0 text-gold" aria-hidden />}
            {ORDER_STATUS[step].text}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Coin faqat zakaz bajarilgan va to'liq to'langanda yoziladi */
function cashbackNote(order: Order) {
  if (order.status === "cancelled") return "Zakaz bekor qilingan, cashback yozilmaydi.";
  if (order.status === "completed" && order.payment === "paid") return "Cashback yozilgan. 7 kundan keyin usta uni sarflay oladi.";
  return "Cashback zakaz bajarilib, to'liq to'langandan keyin yoziladi.";
}

export function OrderDetailsModal({ order, ustaName, onClose }: { order: Order; ustaName: string; onClose: () => void }) {
  const [cancelling, setCancelling] = useState(false);
  const { run, pending } = useAction();
  const next = nextOrderStatuses(order.status);

  if (cancelling) {
    return (
      <ConfirmationDialog
        open
        onClose={() => setCancelling(false)}
        title={`${order.number} ni bekor qilasizmi?`}
        description="Bekor qilingan zakaz qayta ochilmaydi va ustaga cashback yozilmaydi."
        confirmLabel="Zakazni bekor qilish"
        danger
        success="Zakaz bekor qilindi"
        onConfirm={() => setOrderStatus(order.id, "cancelled")}
      />
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Zakaz ${order.number}`}
      footer={next.length > 0 && next.toReversed().map((status) => (
        <Button
          key={status}
          variant={status === "cancelled" ? "danger" : "primary"}
          disabled={pending}
          onClick={() => status === "cancelled" ? setCancelling(true) : run(() => setOrderStatus(order.id, status), `${order.number}: ${ORDER_STATUS[status].text}`)}
        >
          {ACTIONS[status]}
        </Button>
      ))}
    >
      <div className="space-y-5">
        <Flow status={order.status} />
        <DetailList
          items={[
            ["Mijoz", order.clientName],
            ["Telefon", <PhoneLink key="phone" phone={order.clientPhone} />],
            ["Usta", ustaName],
            ["Mahsulot", PRODUCTS[order.product]],
            ["Summa", <span key="amount" className="num">{formatNumber(order.amount)} so'm</span>],
            ["Cashback foizi", formatRate(order.rateBps)],
            ["Cashback", <CoinAmount key="coins" amount={orderCoins(order)} />],
            ["Sana", <span key="date" className="num">{formatDateTime(order.createdAt)}</span>],
          ]}
        />
        <Select
          label="To'lov holati"
          options={toOptions(PAYMENT_STATUS)}
          value={order.payment}
          disabled={pending || order.status === "cancelled"}
          onChange={(event) => run(() => setOrderPayment(order.id, event.target.value as PaymentStatus), "To'lov holati saqlandi")}
        />
        <p className="text-small text-muted">{cashbackNote(order)}</p>
      </div>
    </Modal>
  );
}
