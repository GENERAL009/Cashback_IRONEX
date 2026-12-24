"use client";

import { BadgePercent, FileText, Gift } from "lucide-react";
import Link from "next/link";
import { CoinAmount } from "@/components/brand/coin";
import { LevelBadge } from "@/components/brand/level";
import { Card } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { type RankedUsta, rankUstas } from "@/features/leaderboard/ranking";
import { DEMO_NOW } from "@/lib/demo/data";
import { monthlySales, salesYear } from "@/lib/demo/data/orders";
import { CURRENT_MONTH } from "@/lib/demo/data/ustas";
import { useDemo } from "@/lib/demo/store";
import { ORDER_STATUS, PRODUCTS } from "@/lib/domain/labels";
import { orderCoins, SOM_PER_BALL } from "@/lib/domain/rules";
import type { Order } from "@/lib/domain/types";
import { formatDate, formatNumber, shortName } from "@/lib/format";
import { SalesChart } from "./sales-chart";

const TOP_COLUMNS: Column<RankedUsta>[] = [
  { key: "name", header: "Ism", cell: ({ usta, rank }) => <span className="font-medium"><span className="num mr-2.5 text-muted">{rank}</span>{shortName(usta.name)}</span> },
  { key: "level", header: "Daraja", cell: ({ usta }) => <LevelBadge level={usta.level} /> },
  { key: "orders", header: "Buyurtmalar", align: "right", from: "sm", cell: ({ orders }) => <span className="num">{orders}</span> },
  { key: "sales", header: "Savdo, so'm", align: "right", cell: ({ ball }) => <span className="num font-medium">{formatNumber(ball * SOM_PER_BALL)}</span> },
];

const ORDER_COLUMNS: Column<Order>[] = [
  { key: "number", header: "Raqam", cell: (order) => <span className="num font-medium">{order.number}</span> },
  { key: "client", header: "Mijoz", cell: (order) => order.clientName },
  { key: "product", header: "Mahsulot", from: "md", cell: (order) => PRODUCTS[order.product] },
  { key: "status", header: "Holat", from: "sm", cell: (order) => <StatusBadge tone={ORDER_STATUS[order.status].tone}>{ORDER_STATUS[order.status].text}</StatusBadge> },
  { key: "amount", header: "Summa, so'm", align: "right", cell: (order) => <span className="num">{formatNumber(order.amount)}</span> },
  { key: "coins", header: "Cashback", align: "right", from: "lg", cell: (order) => <CoinAmount amount={orderCoins(order)} /> },
];

const allLink = (href: string) => <Link href={href} className="inline-flex min-h-11 items-center text-small font-semibold text-gold-light hover:underline">Hammasi</Link>;

export function AdminDashboard() {
  const applications = useDemo((state) => state.applications);
  const approvals = useDemo((state) => state.approvals);
  const claims = useDemo((state) => state.claims);
  const ustas = useDemo((state) => state.ustas);
  const orders = useDemo((state) => state.orders);

  return (
    <>
      <PageHeader title="Bosh panel" subtitle={<span className="num">{formatDate(DEMO_NOW)}</span>} />
      <div className="grid gap-4 sm:grid-cols-3 lg:gap-6">
        <StatCard icon={FileText} label="Yangi arizalar" value={String(applications.filter((item) => item.status === "new").length)} href="/admin/invoice" />
        <StatCard icon={BadgePercent} label="Cashback tasdig'i" value={String(approvals.filter((item) => item.status === "waiting").length)} href="/admin/cashback" />
        <StatCard icon={Gift} label="Sovg'a so'rovlari" value={String(claims.filter((item) => item.status === "requested").length)} href="/admin/sovgalar" />
      </div>
      <div className="mt-4 grid gap-4 lg:mt-6 lg:gap-6 xl:grid-cols-[1.35fr_1fr]">
        <SalesChart data={monthlySales} year={salesYear} />
        <Card title="Oyning eng faol ustalari" action={allLink("/admin/reyting")} flush>
          <DataTable caption="Oyning eng faol ustalari" columns={TOP_COLUMNS} rows={rankUstas(ustas, CURRENT_MONTH).slice(0, 5)} rowKey={({ usta }) => usta.id} footer={false} />
        </Card>
      </div>
      <Card title="So'nggi zakazlar" action={allLink("/admin/zakazlar")} className="mt-4 lg:mt-6" flush>
        <DataTable caption="So'nggi zakazlar" columns={ORDER_COLUMNS} rows={orders.slice(0, 5)} rowKey={(order) => order.id} footer={false} />
      </Card>
    </>
  );
}
