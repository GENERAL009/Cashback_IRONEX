"use client";

import { Coins, Copy, Pencil, Plus, Ticket, UsersRound } from "lucide-react";
import { useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Toggle } from "@/components/ui/field";
import { FilterSelect } from "@/components/ui/filter-select";
import { PageHeader } from "@/components/ui/page-header";
import { SearchBar } from "@/components/ui/search-bar";
import { StatCard } from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { useToast } from "@/components/ui/toast";
import { Toolbar } from "@/components/ui/toolbar";
import { savePromocode } from "@/lib/demo/actions";
import { DEMO_NOW } from "@/lib/demo/data";
import { useDemo } from "@/lib/demo/store";
import { PROMO_TYPE, type Tone } from "@/lib/domain/labels";
import type { Promocode } from "@/lib/domain/types";
import { formatDate, formatNumber, formatRate } from "@/lib/format";
import { matches, toOptions } from "@/lib/search";
import { useAction } from "@/lib/use-action";
import { PromoFormModal } from "./promo-form";

function promoValue({ type, value }: Promocode) {
  if (type === "coin") return `${formatNumber(value)} coin`;
  if (type === "rate_boost") return `+${formatRate(value)}`;
  return `${value} ta spin`;
}

function promoStatus({ active, used, maxTotal, expiresAt }: Promocode): { text: string; tone: Tone } {
  if (used >= maxTotal) return { text: "Tugagan", tone: "neutral" };
  if (expiresAt < DEMO_NOW) return { text: "Muddati o'tgan", tone: "error" };
  return active ? { text: "Faol", tone: "success" } : { text: "O'chirilgan", tone: "neutral" };
}

function Usage({ used, maxTotal }: Promocode) {
  return (
    <span className="inline-block w-28 text-left">
      <span className="num text-small"><strong className="text-body">{formatNumber(used)}</strong> <span className="text-muted">/ {formatNumber(maxTotal)}</span></span>
      <span className="mt-1 block h-1.5 rounded-full bg-surface" aria-hidden><span className="block h-full rounded-full bg-gold" style={{ width: `${Math.min(100, (used / maxTotal) * 100)}%` }} /></span>
    </span>
  );
}

export function Promocodes() {
  const promocodes = useDemo((state) => state.promocodes);
  const [query, setQuery] = useState("");
  const [type, setType] = useState("");
  const [form, setForm] = useState<{ promo?: Promocode } | null>(null);
  const { run, pending } = useAction();
  const toast = useToast();

  const coins = promocodes.reduce((sum, promo) => sum + (promo.type === "coin" ? promo.used * promo.value : 0), 0);
  const copy = (code: string) => navigator.clipboard.writeText(code).then(() => toast(`${code} nusxalandi`), () => toast("Nusxalab bo'lmadi", "error"));

  const columns: Column<Promocode>[] = [
    {
      key: "code", header: "Kod", sort: (promo) => promo.code, cell: (promo) => (
        <span className="flex items-center gap-1 font-semibold tracking-wide">
          {promo.code}
          <IconButton label={`${promo.code} kodini nusxalash`} className="text-muted" onClick={() => copy(promo.code)}><Copy className="size-4" /></IconButton>
        </span>
      ),
    },
    { key: "type", header: "Turi", from: "lg", cell: (promo) => <span className="text-muted">{PROMO_TYPE[promo.type]}</span> },
    { key: "value", header: "Qiymati", align: "right", from: "sm", cell: (promo) => <span className="num font-medium">{promoValue(promo)}</span> },
    { key: "used", header: "Ishlatilgan", sort: (promo) => promo.used, cell: (promo) => <Usage {...promo} /> },
    { key: "expires", header: "Muddati", from: "md", sort: (promo) => promo.expiresAt, cell: (promo) => <span className="num">{formatDate(promo.expiresAt)}</span> },
    { key: "status", header: "Holat", from: "lg", cell: (promo) => { const { text, tone } = promoStatus(promo); return <StatusBadge tone={tone}>{text}</StatusBadge>; } },
    { key: "active", header: "Yoqilgan", from: "md", cell: (promo) => <Toggle label={promo.code} hideLabel checked={promo.active} disabled={pending} onChange={(active) => run(() => savePromocode({ ...promo, active }), active ? "Promokod yoqildi" : "Promokod o'chirildi")} /> },
    { key: "edit", header: "", align: "right", cell: (promo) => <IconButton label={`${promo.code} ni tahrirlash`} className="ml-auto text-muted" onClick={() => setForm({ promo })}><Pencil className="size-4.5" /></IconButton> },
  ];

  return (
    <>
      <PageHeader title="Promo kodlar" actions={<Button onClick={() => setForm({})}><Plus className="size-4.5" aria-hidden />Yangi promokod</Button>} />
      <div className="mb-4 grid gap-4 sm:grid-cols-3 lg:mb-6 lg:gap-6">
        <StatCard icon={Ticket} label="Faol kodlar" value={String(promocodes.filter((promo) => promoStatus(promo).text === "Faol").length)} />
        <StatCard icon={UsersRound} label="Jami ishlatilgan" value={formatNumber(promocodes.reduce((sum, { used }) => sum + used, 0))} />
        <StatCard icon={Coins} label="Berilgan coin" value={formatNumber(coins)} />
      </div>
      <Card flush>
        <Toolbar>
          <SearchBar label="Kod" value={query} onChange={setQuery} />
          <FilterSelect label="Turi" allLabel="Barcha turlar" options={toOptions(PROMO_TYPE)} value={type} onChange={setType} />
        </Toolbar>
        <DataTable caption="Promokodlar" columns={columns} rows={promocodes.filter((promo) => (!type || promo.type === type) && matches(query, [promo.code]))} rowKey={(promo) => promo.id} />
      </Card>
      {form && <PromoFormModal promo={form.promo} onClose={() => setForm(null)} />}
    </>
  );
}
