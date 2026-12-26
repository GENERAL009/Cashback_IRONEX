"use client";

import { BadgePercent, FileText, Gift } from "lucide-react";
import Link from "next/link";
import { CoinAmount } from "@/components/brand/coin";
import { LevelBadge } from "@/components/brand/level";
import { Card } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/page-header";
import { QueryView } from "@/components/ui/query-view";
import { StatCard } from "@/components/ui/stat-card";
import { ListSkeleton } from "@/components/ui/states";
import { StatusBadge } from "@/components/ui/status-badge";
import { $api } from "@/lib/api/query";
import type { Dashboard, Order } from "@/lib/api/types";
import { ORDER_STATUS } from "@/lib/domain/labels";
import { formatDate, formatNumber, shortName } from "@/lib/format";
import { SalesChart } from "./sales-chart";

type Pending = Dashboard["pending"];
type TopUsta = Dashboard["top_ustas"][number];

/** Asosiy uchlikdan tashqari, faqat ish bo'lganda ko'rinadigan navbatlar */
const QUEUES: { key: keyof Pending; label: string; href: string }[] = [
  { key: "leads", label: "Yangi mijozlar", href: "/admin/mijozlar" },
  { key: "returns", label: "Qaytarish so'rovlari", href: "/admin/zakazlar?tab=qaytarish" },
  { key: "gifts_to_prepare", label: "Tayyorlanadigan sovg'alar", href: "/admin/sovgalar" },
  { key: "gifts_overdue", label: "Olib ketilmagan sovg'alar", href: "/admin/sovgalar" },
];

const TOP_COLUMNS: Column<TopUsta>[] = [
  { key: "name", header: "Ism", cell: (usta) => <span className="font-medium">{shortName(usta.name)}</span> },
  { key: "level", header: "Daraja", cell: (usta) => <LevelBadge name={usta.level} /> },
  { key: "orders", header: "Buyurtmalar", align: "right", from: 450, cell: (usta) => <span className="num">{usta.orders_count}</span> },
  { key: "sales", header: "Savdo, so'm", align: "right", cell: (usta) => <span className="num font-medium">{formatNumber(usta.sales_amount)}</span> },
];

const ORDER_COLUMNS: Column<Order>[] = [
  { key: "number", header: "Raqam", cell: (order) => <span className="num font-medium">{order.number}</span> },
  { key: "client", header: "Mijoz", cell: (order) => order.client_name },
  { key: "product", header: "Mahsulot", from: 590, cell: (order) => order.categories.join(", ") },
  { key: "status", header: "Holat", from: 590, cell: (order) => <StatusBadge {...ORDER_STATUS[order.status]} /> },
  { key: "amount", header: "Summa, so'm", align: "right", cell: (order) => <span className="num">{formatNumber(order.total_amount)}</span> },
  { key: "coins", header: "Cashback", align: "right", from: 700, cell: (order) => order.cashback_amount === null ? <span className="text-muted">Yozilmagan</span> : <CoinAmount amount={order.cashback_amount} /> },
];

const allLink = (href: string) => <Link href={href} className="inline-flex min-h-11 items-center text-small font-semibold text-gold-light hover:underline">Hammasi</Link>;

function Queues({ pending }: { pending: Pending }) {
  const waiting = QUEUES.filter(({ key }) => pending[key] > 0);
  if (waiting.length === 0) return null;
  return (
    <ul className="mt-4 flex flex-wrap gap-2.5">
      {waiting.map(({ key, label, href }) => (
        <li key={key}>
          <Link href={href} className="inline-flex min-h-11 items-center gap-2.5 rounded-md border border-line bg-card px-3.5 transition-colors hover:border-gold/60">
            {label}<strong className="num text-gold-light">{pending[key]}</strong>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function AdminDashboard() {
  const dashboard = $api.useQuery("get", "/api/v1/staff/dashboard");
  const orders = $api.useQuery("get", "/api/v1/staff/orders", { params: { query: { ordering: "-created_at", limit: 5 } } });

  return (
    <>
      <PageHeader title="Bosh panel" subtitle={<span className="num">{formatDate(new Date().toISOString())}</span>} />
      <QueryView query={dashboard}>
        {({ pending, sales_by_month: sales, top_ustas: ustas }) => (
          <>
            <div className="grid gap-4 sm:grid-cols-3 lg:gap-6">
              <StatCard icon={FileText} label="Yangi arizalar" value={formatNumber(pending.applications)} href="/admin/invoice" />
              <StatCard icon={BadgePercent} label="Cashback tasdig'i" value={formatNumber(pending.cashbacks)} href="/admin/cashback" />
              <StatCard icon={Gift} label="Sovg'a so'rovlari" value={formatNumber(pending.gift_claims)} href="/admin/sovgalar" />
            </div>
            <Queues pending={pending} />
            <div className="mt-4 grid gap-4 lg:mt-6 lg:gap-6 xl:grid-cols-[1.35fr_1fr]">
              <SalesChart data={sales} />
              <Card title="Oyning eng faol ustalari" action={allLink("/admin/reyting")} flush>
                <DataTable caption="Oyning eng faol ustalari" columns={TOP_COLUMNS} rows={ustas} rowKey={(usta) => usta.usta_id} footer={false} emptyTitle="Bu oyda hali savdo yo'q" emptyText="Zakaz bajarilgach, usta shu yerda ko'rinadi." />
              </Card>
            </div>
          </>
        )}
      </QueryView>
      <Card title="So'nggi zakazlar" action={allLink("/admin/zakazlar")} className="mt-4 lg:mt-6" flush>
        <QueryView query={orders} skeleton={<ListSkeleton />}>
          {({ items }) => <DataTable caption="So'nggi zakazlar" columns={ORDER_COLUMNS} rows={items} rowKey={(order) => order.id} footer={false} emptyTitle="Hali zakaz yo'q" emptyText="Zakazlar bo'limida birinchi zakazni yarating." />}
        </QueryView>
      </Card>
    </>
  );
}
