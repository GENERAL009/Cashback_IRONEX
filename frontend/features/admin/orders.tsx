"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { CoinAmount } from "@/components/brand/coin";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { FilterSelect } from "@/components/ui/filter-select";
import { PageHeader } from "@/components/ui/page-header";
import { SearchBar } from "@/components/ui/search-bar";
import { StatusBadge } from "@/components/ui/status-badge";
import { Toolbar } from "@/components/ui/toolbar";
import { useDemo } from "@/lib/demo/store";
import { ORDER_STATUS, PAYMENT_STATUS, PRODUCTS } from "@/lib/domain/labels";
import { orderCoins } from "@/lib/domain/rules";
import type { Order } from "@/lib/domain/types";
import { formatCompact, formatDate, formatNumber } from "@/lib/format";
import { matches, toOptions } from "@/lib/search";
import { OrderDetailsModal } from "./order-details";
import { OrderFormModal } from "./order-form";

export function Orders() {
  const orders = useDemo((state) => state.orders);
  const ustas = useDemo((state) => state.ustas);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [payment, setPayment] = useState("");
  const [product, setProduct] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const ustaName = (order: Order) => ustas.find((usta) => usta.id === order.ustaId)?.name ?? "";
  const opened = orders.find((order) => order.id === openId);
  const visible = orders.filter((order) =>
    (!status || order.status === status) &&
    (!payment || order.payment === payment) &&
    (!product || order.product === product) &&
    matches(query, [order.number, order.clientName, ustaName(order)], order.clientPhone));
  const total = visible.reduce((sum, order) => sum + (order.status === "cancelled" ? 0 : order.amount), 0);

  const columns: Column<Order>[] = [
    { key: "number", header: "Raqam", sort: (order) => order.number, cell: (order) => <span className="num font-medium">{order.number}</span> },
    { key: "client", header: "Mijoz", sort: (order) => order.clientName, cell: (order) => order.clientName },
    { key: "usta", header: "Usta", from: "lg", sort: ustaName, cell: ustaName },
    { key: "product", header: "Mahsulot", from: "lg", cell: (order) => PRODUCTS[order.product] },
    { key: "amount", header: "Summa, so'm", align: "right", from: "sm", sort: (order) => order.amount, cell: (order) => <span className="num font-medium">{formatNumber(order.amount)}</span> },
    { key: "status", header: "Holat", cell: (order) => <StatusBadge tone={ORDER_STATUS[order.status].tone}>{ORDER_STATUS[order.status].text}</StatusBadge> },
    { key: "payment", header: "To'lov", from: "md", cell: (order) => <StatusBadge tone={PAYMENT_STATUS[order.payment].tone}>{PAYMENT_STATUS[order.payment].text}</StatusBadge> },
    { key: "coins", header: "Cashback", align: "right", from: "xl", sort: orderCoins, cell: (order) => <CoinAmount amount={orderCoins(order)} /> },
    { key: "date", header: "Sana", align: "right", from: "xl", sort: (order) => order.createdAt, cell: (order) => <span className="num text-muted">{formatDate(order.createdAt)}</span> },
  ];

  return (
    <>
      <PageHeader
        title="Zakazlar"
        subtitle={`${visible.length} ta zakaz, ${formatCompact(total)} so'm`}
        actions={<Button onClick={() => setCreating(true)}><Plus className="size-4.5" aria-hidden />Yangi zakaz</Button>}
      />
      <Card flush>
        <Toolbar>
          <SearchBar label="Raqam, mijoz yoki usta" value={query} onChange={setQuery} />
          <FilterSelect label="Zakaz holati" allLabel="Barcha holatlar" options={toOptions(ORDER_STATUS)} value={status} onChange={setStatus} />
          <FilterSelect label="To'lov holati" allLabel="Barcha to'lovlar" options={toOptions(PAYMENT_STATUS)} value={payment} onChange={setPayment} />
          <FilterSelect label="Mahsulot" allLabel="Barcha mahsulotlar" options={toOptions(PRODUCTS)} value={product} onChange={setProduct} />
        </Toolbar>
        <DataTable caption="Zakazlar" columns={columns} rows={visible} rowKey={(order) => order.id} onSelect={(order) => setOpenId(order.id)} />
      </Card>
      {opened && <OrderDetailsModal order={opened} ustaName={ustaName(opened)} onClose={() => setOpenId(null)} />}
      {creating && <OrderFormModal onClose={() => setCreating(false)} />}
    </>
  );
}
