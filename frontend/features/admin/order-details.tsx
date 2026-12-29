"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DetailList } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { PhoneLink } from "@/components/ui/phone-link";
import { QueryView } from "@/components/ui/query-view";
import { ReasonDialog } from "@/components/ui/reason-dialog";
import { ListSkeleton } from "@/components/ui/states";
import { StatusBadge } from "@/components/ui/status-badge";
import { api } from "@/lib/api/client";
import { $api } from "@/lib/api/query";
import type { OrderDetail, OrderStatus } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { ORDER_STATUS, RETURN_STATUS, UNIT } from "@/lib/domain/labels";
import { nextOrderStatuses } from "@/lib/domain/rules";
import { formatDateTime, formatNumber } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { type OrderUsta, OrderUstaField } from "./order-usta";
import { OrderPayments } from "./order-payments";
import { ReturnDialog } from "./return-dialog";

const FLOW: OrderStatus[] = ["draft", "confirmed", "in_production", "completed"];
const TRANSITIONS = {
  confirmed: "Tasdiqlash",
  in_production: "Ishlab chiqarishga berish",
  completed: "Bajarildi deb belgilash",
  cancelled: "Bekor qilish",
};
type Target = keyof typeof TRANSITIONS;

function Flow({ status }: { status: OrderStatus }) {
  const current = FLOW.indexOf(status);
  if (current < 0) return <StatusBadge {...ORDER_STATUS[status]} />;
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

function Items({ order }: { order: OrderDetail }) {
  return (
    <section>
      <h3 className="mb-1 font-semibold">Mahsulotlar</h3>
      <ul className="divide-y divide-line">
        {order.items.map((item) => (
          <li key={item.id} className="flex min-h-12 items-center justify-between gap-4 py-2">
            <span>{item.title}<span className="num block text-small text-muted">{Number(item.quantity).toString().replace(".", ",")} {UNIT[item.unit]}</span></span>
            <span className="num whitespace-nowrap">{formatNumber(item.amount)} so'm</span>
          </li>
        ))}
        {order.service_amount > 0 && <li className="flex min-h-12 items-center justify-between gap-4"><span>Yetkazish va o'rnatish</span><span className="num">{formatNumber(order.service_amount)} so'm</span></li>}
        <li className="flex min-h-12 items-center justify-between gap-4 font-semibold"><span>Jami</span><span className="num text-h3">{formatNumber(order.total_amount)} so'm</span></li>
      </ul>
    </section>
  );
}

function Returns({ returns }: { returns: OrderDetail["returns"] }) {
  if (returns.length === 0) return null;
  return (
    <section>
      <h3 className="mb-1 font-semibold">Qaytarishlar</h3>
      <ul className="divide-y divide-line">
        {returns.map((item) => (
          <li key={item.id} className="flex min-h-12 items-center justify-between gap-4 py-2">
            <span><span className="num">{formatNumber(item.amount)} so'm</span><span className="block text-small text-muted">{item.reason}</span></span>
            <StatusBadge {...RETURN_STATUS[item.status]} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Zakaz yopilguncha ustani almashtirish mumkin. Yopilgach coin kimga va qancha berilgani ko'rinadi. */
function UstaSection({ order }: { order: OrderDetail }) {
  const { run, pending } = useAction();
  const usta = order.usta_id && order.usta_name ? { id: order.usta_id, name: order.usta_name } : null;
  if (nextOrderStatuses(order.status).length > 0) {
    const change = (next: OrderUsta | null) => run(
      () => api.PATCH("/api/v1/staff/orders/{order_id}", { params: { path: { order_id: order.id } }, body: { usta_id: next?.id ?? null } }),
      next ? "Usta tanlandi" : "Usta olib tashlandi",
    );
    return <OrderUstaField usta={usta} coins={order.expected_coins} disabled={pending} onChange={change} />;
  }
  if (!usta) return null;
  const coins = order.coin_amount === null && order.status === "completed"
    ? `To'liq to'langach ${formatNumber(order.expected_coins)} coin beriladi`
    : `${formatNumber(order.coin_amount ?? 0)} coin`;
  return <DetailList items={[["Usta", usta.name], ["Ustaga berilgan", <span key="coins" className="num">{coins}</span>]]} />;
}

function OrderView({ order }: { order: OrderDetail }) {
  return (
    <div className="space-y-6">
      <Flow status={order.status} />
      <DetailList
        items={[
          ["Mijoz", order.client_name],
          ["Telefon", <PhoneLink key="phone" phone={order.client_phone} />],
          ["Hujjat raqami", <span key="document" className="num">{order.document_ref}</span>],
          ["Yaratilgan", <span key="date" className="num">{formatDateTime(order.created_at)}</span>],
        ]}
      />
      <UstaSection order={order} />
      <Items order={order} />
      {order.note && (
        <section>
          <h3 className="mb-1 font-semibold">Izoh</h3>
          <p className="whitespace-pre-line text-muted">{order.note}</p>
        </section>
      )}
      <OrderPayments order={order} />
      <Returns returns={order.returns} />
    </div>
  );
}

function Actions({ order, onCancel, onReturn }: { order: OrderDetail; onCancel: () => void; onReturn: () => void }) {
  const { run, pending } = useAction();
  if (order.status === "completed") return <Button variant="secondary" onClick={onReturn}>Mijoz qaytardi</Button>;
  return (nextOrderStatuses(order.status) as Target[]).toReversed().map((status) => (
    <Button
      key={status}
      variant={status === "cancelled" ? "danger" : "primary"}
      disabled={pending}
      onClick={() => status === "cancelled" ? onCancel() : run(
        () => api.POST("/api/v1/staff/orders/{order_id}/transition", { params: { path: { order_id: order.id } }, body: { status } }),
        `${order.number}: ${ORDER_STATUS[status].text}`,
      )}
    >
      {TRANSITIONS[status]}
    </Button>
  ));
}

export function OrderDetailsModal({ order: { id, number }, onClose }: { order: { id: string; number: string }; onClose: () => void }) {
  const params = { path: { order_id: id } };
  const query = $api.useQuery("get", "/api/v1/staff/orders/{order_id}", { params });
  const [dialog, setDialog] = useState<"cancel" | "return" | null>(null);
  const order = query.data;
  const closed = order?.status === "cancelled" || order?.status === "returned";

  if (dialog === "cancel") {
    return (
      <ReasonDialog
        onClose={() => setDialog(null)}
        title={`${number} ni bekor qilasizmi?`}
        description="Bekor qilingan zakaz qayta ochilmaydi."
        confirmLabel="Zakazni bekor qilish"
        danger
        success="Zakaz bekor qilindi"
        onConfirm={(reason) => api.POST("/api/v1/staff/orders/{order_id}/transition", { params, body: { status: "cancelled", reason } })}
      />
    );
  }
  if (dialog === "return" && order) return <ReturnDialog order={order} onClose={() => setDialog(null)} />;

  return (
    <Modal
      open
      onClose={onClose}
      title={`Zakaz ${number}`}
      footer={order && !closed && <Actions order={order} onCancel={() => setDialog("cancel")} onReturn={() => setDialog("return")} />}
    >
      <QueryView query={query} skeleton={<ListSkeleton rows={8} />}>{(data) => <OrderView order={data} />}</QueryView>
    </Modal>
  );
}
