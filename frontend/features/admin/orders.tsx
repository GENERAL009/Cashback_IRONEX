"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";
import { CoinAmount } from "@/components/brand/coin";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CompactSelect } from "@/components/ui/compact-select";
import { type Column, ServerTable } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/page-header";
import { SearchBar } from "@/components/ui/search-bar";
import { StatusBadge } from "@/components/ui/status-badge";
import { Tabs } from "@/components/ui/tabs";
import { Toolbar } from "@/components/ui/toolbar";
import { $api } from "@/lib/api/query";
import type { Order, OrderingOf, OrderStatus, PaymentStatus } from "@/lib/api/types";
import { optionsOf, ORDER_STATUS, PAYMENT_STATUS } from "@/lib/domain/labels";
import { formatDate, formatNumber } from "@/lib/format";
import { useList } from "@/lib/use-list";
import { toOptions, useCategories } from "./lists";
import { OrderDetailsModal } from "./order-details";
import { OrderFormModal } from "./order-form";
import { Returns } from "./returns";

type Ordering = OrderingOf<"/api/v1/staff/orders">;
type Tab = "orders" | "returns";

const COLUMNS: Column<Order, Ordering>[] = [
  { key: "number", header: "Raqam", ordering: "number", cell: (order) => <><span className="num font-medium">{order.number}</span><span className="block text-small text-muted @min-[450px]:hidden">{order.client_name}</span></> },
  { key: "client", header: "Mijoz", from: 450, ordering: "client_name", cell: (order) => order.client_name },
  { key: "usta", header: "Usta", from: 760, cell: (order) => order.usta_name ?? <span className="text-muted">Biriktirilmagan</span> },
  { key: "product", header: "Mahsulot", from: 700, wrap: true, cell: (order) => order.categories.join(", ") },
  { key: "amount", header: "Summa, so'm", align: "right", from: 590, ordering: "total_amount", cell: (order) => <span className="num font-medium">{formatNumber(order.total_amount)}</span> },
  { key: "status", header: "Holat", cell: (order) => <StatusBadge {...ORDER_STATUS[order.status]} /> },
  { key: "payment", header: "To'lov", from: 900, cell: (order) => <StatusBadge {...PAYMENT_STATUS[order.payment_status]} /> },
  { key: "coins", header: "Cashback", align: "right", from: 1120, cell: (order) => order.cashback_amount === null ? <span className="text-muted">Yozilmagan</span> : <CoinAmount amount={order.cashback_amount} /> },
  { key: "date", header: "Sana", align: "right", from: 1120, ordering: "created_at", cell: (order) => <span className="num text-muted">{formatDate(order.created_at)}</span> },
];

function OrderList() {
  const [status, setStatus] = useState<OrderStatus | "">("");
  const [payment_status, setPayment] = useState<PaymentStatus | "">("");
  const [category_id, setCategory] = useState("");
  const [opened, setOpened] = useState<Order | null>(null);
  const { state, params } = useList({ filters: { status, payment_status, category_id }, ordering: "-created_at" as Ordering });
  const query = $api.useQuery("get", "/api/v1/staff/orders", { params: { query: params } }, { placeholderData: keepPreviousData });
  const categories = useCategories();

  return (
    <Card flush>
      <Toolbar>
        <SearchBar label="Raqam, mijoz yoki usta" value={state.search} onChange={state.setSearch} />
        <CompactSelect label="Zakaz holati" emptyLabel="Barcha holatlar" options={optionsOf(ORDER_STATUS)} value={status} onChange={setStatus} />
        <CompactSelect label="To'lov holati" emptyLabel="Barcha to'lovlar" options={optionsOf(PAYMENT_STATUS)} value={payment_status} onChange={setPayment} />
        <CompactSelect label="Mahsulot" emptyLabel="Barcha mahsulotlar" options={toOptions(categories)} value={category_id} onChange={setCategory} />
      </Toolbar>
      <ServerTable caption="Zakazlar" query={query} list={state} columns={COLUMNS} rowKey={(order) => order.id} onSelect={setOpened} />
      {opened && <OrderDetailsModal order={opened} onClose={() => setOpened(null)} />}
    </Card>
  );
}

export function Orders({ initialTab }: { initialTab: Tab }) {
  const [tab, setTab] = useState(initialTab);
  const [creating, setCreating] = useState(false);
  return (
    <>
      <PageHeader title="Zakazlar" actions={<Button onClick={() => setCreating(true)}><Plus className="size-4.5" aria-hidden />Yangi zakaz</Button>} />
      <Tabs label="Zakazlar bo'limi" value={tab} onChange={setTab} tabs={[{ key: "orders", label: "Zakazlar" }, { key: "returns", label: "Qaytarishlar" }]}>
        {tab === "orders" ? <OrderList /> : <Returns />}
      </Tabs>
      {creating && <OrderFormModal onClose={() => setCreating(false)} />}
    </>
  );
}
