"use client";

import { Coins, Copy, Pencil, Plus, Ticket, UsersRound } from "lucide-react";
import { useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CompactSelect } from "@/components/ui/compact-select";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Toggle } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { QueryView } from "@/components/ui/query-view";
import { SearchBar } from "@/components/ui/search-bar";
import { StatCard } from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { useToast } from "@/components/ui/toast";
import { Toolbar } from "@/components/ui/toolbar";
import { api } from "@/lib/api/client";
import { $api } from "@/lib/api/query";
import { useSession } from "@/lib/api/session";
import type { Promocode, PromoType } from "@/lib/api/types";
import { type Label, optionsOf, PROMO_TYPE } from "@/lib/domain/labels";
import { formatDate, formatNumber } from "@/lib/format";
import { matches } from "@/lib/search";
import { useAction } from "@/lib/use-action";
import { FeatureSwitch } from "./feature-switch";
import { useSettings } from "./lists";
import { PromoFormModal } from "./promo-form";

/** Kodlar yuzlab bo'ladi, statistika uchun hammasi kerak */
const ALL = 1000;

const promoValue = ({ type, value }: Promocode) => (type === "coin" ? `${formatNumber(value)} coin` : `${value} ta spin`);

const ACTIVE: Label = { text: "Faol", tone: "success" };

/** Spin beradigan kod ruletka yashirilganda ishlamaydi, server uni rad etadi */
function promoStatus(promo: Promocode, rouletteHidden: boolean): Label {
  if (promo.used_count >= promo.max_total) return { text: "Tugagan", tone: "neutral" };
  if (new Date(promo.valid_to) <= new Date()) return { text: "Muddati o'tgan", tone: "error" };
  if (!promo.is_active) return { text: "O'chirilgan", tone: "neutral" };
  return promo.type === "spin" && rouletteHidden ? { text: "Ruletka o'chiq", tone: "neutral" } : ACTIVE;
}

function Usage({ promo: { used_count: used, max_total: limit } }: { promo: Promocode }) {
  return (
    <span className="inline-block w-28 text-left">
      <span className="num text-small"><strong className="text-body">{formatNumber(used)}</strong> <span className="text-muted">/ {formatNumber(limit)}</span></span>
      <span className="mt-1 block h-1.5 rounded-full bg-surface" aria-hidden><span className="block h-full rounded-full bg-gold" style={{ width: `${Math.min(100, (used / limit) * 100)}%` }} /></span>
    </span>
  );
}

function PromoTable({ promocodes, statusOf, onEdit }: { promocodes: Promocode[]; statusOf: (promo: Promocode) => Label; onEdit: (promo: Promocode) => void }) {
  const { isAdmin } = useSession();
  const [search, setSearch] = useState("");
  const [type, setType] = useState<PromoType | "">("");
  const { run, pending } = useAction();
  const toast = useToast();

  const copy = (code: string) => navigator.clipboard.writeText(code).then(() => toast(`${code} nusxalandi`), () => toast("Nusxalab bo'lmadi", "error"));
  const setActive = (promo: Promocode, is_active: boolean) => run(
    () => api.PATCH("/api/v1/staff/promocodes/{promocode_id}", { params: { path: { promocode_id: promo.id } }, body: { is_active } }),
    is_active ? "Promokod yoqildi" : "Promokod o'chirildi",
  );

  const columns: Column<Promocode>[] = [
    {
      key: "code", header: "Kod", sort: (promo) => promo.code, cell: (promo) => (
        <span className="flex items-center gap-1 font-semibold tracking-wide">
          <span>{promo.code}<span className="num block text-small font-normal text-muted @min-[590px]:hidden">{promoValue(promo)}</span></span>
          <IconButton label={`${promo.code} kodini nusxalash`} className="text-muted" onClick={() => copy(promo.code)}><Copy className="size-4" /></IconButton>
        </span>
      ),
    },
    { key: "type", header: "Turi", from: 960, cell: (promo) => <span className="text-muted">{PROMO_TYPE[promo.type]}</span> },
    { key: "value", header: "Qiymati", align: "right", from: 590, cell: (promo) => <span className="num font-medium">{promoValue(promo)}</span> },
    { key: "used", header: "Ishlatilgan", from: 450, sort: (promo) => promo.used_count, cell: (promo) => <Usage promo={promo} /> },
    { key: "expires", header: "Muddati", from: 700, sort: (promo) => promo.valid_to, cell: (promo) => <span className="num">{formatDate(promo.valid_to)}</span> },
    { key: "status", header: "Holat", from: 900, cell: (promo) => <StatusBadge {...statusOf(promo)} /> },
  ];
  if (isAdmin) {
    columns.push(
      { key: "active", header: "Yoqilgan", from: 590, cell: (promo) => <Toggle label={promo.code} hideLabel checked={promo.is_active} disabled={pending} onChange={(active) => setActive(promo, active)} /> },
      { key: "edit", header: "", align: "right", cell: (promo) => <IconButton label={`${promo.code} ni tahrirlash`} className="ml-auto text-muted" onClick={() => onEdit(promo)}><Pencil className="size-4.5" /></IconButton> },
    );
  }

  return (
    <Card flush>
      <Toolbar>
        <SearchBar label="Kod" value={search} onChange={setSearch} />
        <CompactSelect label="Turi" emptyLabel="Barcha turlar" options={optionsOf(PROMO_TYPE)} value={type} onChange={setType} />
      </Toolbar>
      <DataTable caption="Promokodlar" columns={columns} rows={promocodes.filter((promo) => (!type || promo.type === type) && matches(search, [promo.code]))} rowKey={(promo) => promo.id} />
    </Card>
  );
}

export function Promocodes() {
  const { isAdmin } = useSession();
  const query = $api.useQuery("get", "/api/v1/staff/promocodes", { params: { query: { limit: ALL } } });
  const { data: settings } = useSettings();
  const [form, setForm] = useState<{ promo?: Promocode } | null>(null);
  const statusOf = (promo: Promocode) => promoStatus(promo, settings?.roulette_enabled === false);

  return (
    <>
      <PageHeader title="Promo kodlar" actions={isAdmin && <Button onClick={() => setForm({})}><Plus className="size-4.5" aria-hidden />Yangi promokod</Button>} />
      <FeatureSwitch setting="promocodes_enabled" name="Promokodlar" hiddenNote="Ustalar kod kirita olmaydi. Kodlar saqlanib turadi va qayta yoqilganda ishlaydi." />
      <QueryView query={query}>
        {({ items }) => {
          const promocodes = items as Promocode[];
          const sum = (count: (promo: Promocode) => number) => formatNumber(promocodes.reduce((total, promo) => total + count(promo), 0));
          return (
            <>
              <div className="mb-4 grid gap-4 sm:grid-cols-3 lg:mb-6 lg:gap-6">
                <StatCard icon={Ticket} label="Faol kodlar" value={sum((promo) => Number(statusOf(promo) === ACTIVE))} />
                <StatCard icon={UsersRound} label="Jami ishlatilgan" value={sum((promo) => promo.used_count)} />
                <StatCard icon={Coins} label="Berilgan bonus coin" value={sum((promo) => (promo.type === "coin" ? promo.used_count * promo.value : 0))} />
              </div>
              <PromoTable promocodes={promocodes} statusOf={statusOf} onEdit={(promo) => setForm({ promo })} />
            </>
          );
        }}
      </QueryView>
      {form && <PromoFormModal promo={form.promo} onClose={() => setForm(null)} />}
    </>
  );
}
