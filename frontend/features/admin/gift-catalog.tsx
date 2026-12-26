"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { CoinAmount } from "@/components/brand/coin";
import { LevelBadge } from "@/components/brand/level";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { type Column, ServerTable } from "@/components/ui/data-table";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { Toggle } from "@/components/ui/field";
import { SearchBar } from "@/components/ui/search-bar";
import { Toolbar } from "@/components/ui/toolbar";
import { GiftImage } from "@/features/gifts/gift-image";
import { api } from "@/lib/api/client";
import { $api } from "@/lib/api/query";
import { useSession } from "@/lib/api/session";
import type { StaffGift } from "@/lib/api/types";
import { formatNumber } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { useList } from "@/lib/use-list";
import { GiftFormModal } from "./gift-form";
import { useLevels } from "./lists";

export function GiftCatalog() {
  const { isAdmin } = useSession();
  const [form, setForm] = useState<{ gift?: StaffGift } | null>(null);
  const [deleting, setDeleting] = useState<StaffGift | null>(null);
  const { run, pending } = useAction();
  const { state, params } = useList();
  const query = $api.useQuery("get", "/api/v1/staff/gifts", { params: { query: params } }, { placeholderData: keepPreviousData });
  const { data: levels = [] } = useLevels();

  const setActive = (gift: StaffGift, is_active: boolean) => run(
    () => api.PATCH("/api/v1/staff/gifts/{gift_id}", { params: { path: { gift_id: gift.id } }, body: { is_active } }),
    is_active ? "Sovg'a yoqildi" : "Sovg'a o'chirib qo'yildi",
  );

  const columns: Column<StaffGift>[] = [
    {
      key: "name", header: "Sovg'a", cell: (gift) => (
        <span className="flex items-center gap-3 py-2 font-medium">
          <GiftImage src={gift.image_url} alt="" className="h-12 w-16 shrink-0 rounded-sm border border-line" />
          {gift.name}
        </span>
      ),
    },
    { key: "price", header: "Narxi", align: "right", from: 590, cell: (gift) => gift.coin_price === null ? <span className="text-muted">Do'konda yo'q</span> : <CoinAmount amount={gift.coin_price} /> },
    {
      key: "level", header: "Bosqich", from: 700, cell: (gift) => {
        const level = levels.find(({ gifts }) => gifts.some(({ id }) => id === gift.id));
        return level ? <LevelBadge name={level.name} color={level.color} /> : <span className="text-muted">Yo'q</span>;
      },
    },
    { key: "stock", header: "Omborda", align: "right", from: 340, cell: (gift) => <><span className={gift.available > 0 ? "num" : "text-error"}>{gift.available > 0 ? formatNumber(gift.available) : "Tugadi"}</span>{gift.reserved > 0 && <span className="num block text-small text-muted">{gift.reserved} tasi band</span>}</> },
    { key: "active", header: "Faol", from: 700, cell: (gift) => <Toggle label={gift.name} hideLabel checked={gift.is_active} disabled={pending || !isAdmin} onChange={(active) => setActive(gift, active)} /> },
  ];
  if (isAdmin) {
    columns.push({
      key: "actions", header: "", align: "right", cell: (gift) => (
        <DropdownMenu
          label={`${gift.name}: amallar`}
          items={[
            { label: "Tahrirlash", icon: Pencil, onSelect: () => setForm({ gift }) },
            { label: "O'chirish", icon: Trash2, danger: true, onSelect: () => setDeleting(gift) },
          ]}
        />
      ),
    });
  }

  return (
    <Card flush>
      <Toolbar>
        <SearchBar label="Sovg'a nomi" value={state.search} onChange={state.setSearch} />
        {isAdmin && <Button onClick={() => setForm({})}><Plus className="size-4.5" aria-hidden />Yangi sovg'a</Button>}
      </Toolbar>
      <ServerTable caption="Sovg'alar katalogi" query={query} list={state} columns={columns} rowKey={(gift) => gift.id} />
      {form && <GiftFormModal gift={form.gift} onClose={() => setForm(null)} />}
      <ConfirmationDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Sovg'ani o'chirasizmi?"
        description={`${deleting?.name} katalogdan butunlay o'chadi. Ustalar so'ragan yoki bosqichga biriktirilgan sovg'a o'chmaydi, uni "Faol" tugmasi bilan yashirish mumkin.`}
        confirmLabel="O'chirish"
        danger
        success="Sovg'a o'chirildi"
        onConfirm={() => api.DELETE("/api/v1/staff/gifts/{gift_id}", { params: { path: { gift_id: deleting!.id } } })}
      />
    </Card>
  );
}
