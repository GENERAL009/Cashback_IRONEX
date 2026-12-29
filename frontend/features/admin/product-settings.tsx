"use client";

import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { RateCell, TextCell } from "@/components/ui/number-input";
import { QueryView } from "@/components/ui/query-view";
import { api } from "@/lib/api/client";
import { $api } from "@/lib/api/query";
import { useSession } from "@/lib/api/session";
import type { Category } from "@/lib/api/types";
import { FULL_RATE } from "@/lib/domain/rules";
import { useAction } from "@/lib/use-action";

type Row = Omit<Category, "cashback_bps"> & { cashback_bps: number | null };

const isRateWrong = ({ cashback_bps }: Row) => cashback_bps === null || cashback_bps > FULL_RATE;

function findError(rows: Row[]) {
  if (rows.some(({ name }) => !name.trim())) return "Mahsulot nomini yozing";
  if (rows.some(isRateWrong)) return "Foiz 0 dan 100 gacha bo'lsin";
  return null;
}

function ProductTable({ saved }: { saved: Category[] }) {
  const { isAdmin } = useSession();
  const [draft, setDraft] = useState<Row[] | null>(null);
  const { run, pending } = useAction();
  const rows: Row[] = draft ?? saved;
  const error = findError(rows);
  const change = (id: string, changes: Partial<Row>) => setDraft(rows.map((row) => (row.id === id ? { ...row, ...changes } : row)));

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!draft || error) return;
    // Tekshiruvdan o'tgan: bo'sh foiz yo'q
    const categories = draft.map(({ id, name, cashback_bps }) => ({ id, name: name.trim(), cashback_bps: cashback_bps as number }));
    if (await run(() => api.PUT("/api/v1/staff/categories", { body: { categories } }), "Mahsulotlar saqlandi")) setDraft(null);
  }

  return (
    <Card title="Mahsulotlar va foizlar" flush className="max-w-3xl">
      <form onSubmit={save} noValidate>
        <table className="w-full table-fixed text-left">
          <thead>
            <tr className="border-b border-line text-small text-muted">
              <th scope="col" className="h-11 pl-4 pr-2 font-medium sm:pl-5">Mahsulot nomi</th>
              <th scope="col" className="w-32 pl-2 pr-4 font-medium sm:w-40 sm:pr-5">Ustaga foiz</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={row.id} className="h-17 border-b border-line/70 last:border-0">
                <td className="pl-4 pr-2 sm:pl-5">
                  <TextCell label={`${saved[index]?.name}: nomi`} maxLength={100} value={row.name} disabled={!isAdmin || pending} invalid={!row.name.trim()} onChange={(name) => change(row.id, { name })} />
                </td>
                <td className="pl-2 pr-4 sm:pr-5">
                  <RateCell label={`${saved[index]?.name}: ustaga foiz`} value={row.cashback_bps} disabled={!isAdmin || pending} invalid={isRateWrong(row)} onChange={(cashback_bps) => change(row.id, { cashback_bps })} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="space-y-4 border-t border-line p-4 sm:px-5">
          <p className={error ? "text-error" : "text-muted"} role={error ? "alert" : undefined}>
            {error ?? "Zakazda usta tanlansa, zakaz bajarilib, to'liq to'langach unga shu foizdan coin beriladi. Oldin berilgan coin o'zgarmaydi. Yangi nom eski zakazlarda ham ko'rinadi."}
          </p>
          {isAdmin && (
            <div className="flex justify-end gap-3">
              <Button variant="ghost" disabled={!draft || pending} onClick={() => setDraft(null)}>Bekor qilish</Button>
              <Button type="submit" disabled={!draft || error !== null} loading={pending}>Saqlash</Button>
            </div>
          )}
        </div>
      </form>
    </Card>
  );
}

export function ProductSettings() {
  const query = $api.useQuery("get", "/api/v1/staff/categories");
  return <QueryView query={query}>{(saved) => <ProductTable saved={saved} />}</QueryView>;
}
