"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { CoinAmount } from "@/components/brand/coin";
import { LevelBadge } from "@/components/brand/level";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { type Column, DataTable } from "@/components/ui/data-table";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { Toggle } from "@/components/ui/field";
import { SearchBar } from "@/components/ui/search-bar";
import { Toolbar } from "@/components/ui/toolbar";
import { GiftImage } from "@/features/gifts/gift-image";
import { deleteGift, saveGift } from "@/lib/demo/actions";
import { useDemo } from "@/lib/demo/store";
import type { Gift } from "@/lib/domain/types";
import { matches } from "@/lib/search";
import { useAction } from "@/lib/use-action";
import { GiftFormModal } from "./gift-form";

export function GiftCatalog() {
  const gifts = useDemo((state) => state.gifts);
  const levels = useDemo((state) => state.levels);
  const [query, setQuery] = useState("");
  const [form, setForm] = useState<{ gift?: Gift } | null>(null);
  const [deleting, setDeleting] = useState<Gift | null>(null);
  const { run, pending } = useAction();

  const columns: Column<Gift>[] = [
    {
      key: "name", header: "Sovg'a", sort: (gift) => gift.name, cell: (gift) => (
        <span className="flex items-center gap-3 py-2 font-medium">
          <GiftImage src={gift.image} alt="" sizes="72px" className="h-12 w-16 shrink-0 rounded-sm border border-line" />
          {gift.name}
        </span>
      ),
    },
    { key: "price", header: "Narxi", align: "right", from: "sm", sort: (gift) => gift.coinPrice ?? 0, cell: (gift) => gift.coinPrice === null ? <span className="text-muted">Do'konda yo'q</span> : <CoinAmount amount={gift.coinPrice} /> },
    {
      key: "level", header: "Bosqich", from: "lg", cell: (gift) => {
        const level = levels.find(({ giftId }) => giftId === gift.id);
        return level ? <LevelBadge level={level.key} /> : <span className="text-muted">Yo'q</span>;
      },
    },
    { key: "stock", header: "Omborda", align: "right", sort: (gift) => gift.stock, cell: (gift) => <span className={gift.stock === 0 ? "text-error" : "num"}>{gift.stock === 0 ? "Tugadi" : gift.stock}</span> },
    { key: "active", header: "Faol", from: "md", cell: (gift) => <Toggle label={gift.name} hideLabel checked={gift.active} disabled={pending} onChange={(active) => run(() => saveGift({ ...gift, active }), active ? "Sovg'a yoqildi" : "Sovg'a o'chirib qo'yildi")} /> },
    {
      key: "actions", header: "", align: "right", cell: (gift) => (
        <DropdownMenu
          label={`${gift.name}: amallar`}
          items={[
            { label: "Tahrirlash", icon: Pencil, onSelect: () => setForm({ gift }) },
            { label: "O'chirish", icon: Trash2, danger: true, onSelect: () => setDeleting(gift) },
          ]}
        />
      ),
    },
  ];

  return (
    <Card flush>
      <Toolbar>
        <SearchBar label="Sovg'a nomi" value={query} onChange={setQuery} />
        <Button onClick={() => setForm({})}><Plus className="size-4.5" aria-hidden />Yangi sovg'a</Button>
      </Toolbar>
      <DataTable caption="Sovg'alar katalogi" columns={columns} rows={gifts.filter((gift) => matches(query, [gift.name]))} rowKey={(gift) => gift.id} />
      {form && <GiftFormModal gift={form.gift} onClose={() => setForm(null)} />}
      <ConfirmationDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Sovg'ani o'chirasizmi?"
        description={`${deleting?.name} do'kondan va bosqich sovg'alaridan olib tashlanadi. Vaqtincha yashirish uchun "Faol" ni o'chirib qo'yish kifoya.`}
        confirmLabel="O'chirish"
        danger
        success="Sovg'a o'chirildi"
        onConfirm={() => deleteGift(deleting!.id)}
      />
    </Card>
  );
}
