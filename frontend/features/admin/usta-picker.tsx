"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { LevelBadge } from "@/components/brand/level";
import { Input } from "@/components/ui/field";
import { $api } from "@/lib/api/query";
import type { Usta } from "@/lib/api/types";
import { formatPhone } from "@/lib/format";
import { useList } from "@/lib/use-list";

const RESULTS = 5;

function Results({ query, onPick }: { query: { search?: string; limit: number }; onPick: (usta: Usta) => void }) {
  const { data } = $api.useQuery("get", "/api/v1/staff/ustas", { params: { query: { ...query, status: "active" } } }, { placeholderData: keepPreviousData });
  if (!data) return null;
  if (data.items.length === 0) return <p className="mt-2 text-small text-muted">Bunday usta topilmadi</p>;
  return (
    <ul className="mt-2 divide-y divide-line rounded-md border border-line bg-surface">
      {data.items.map((usta) => (
        <li key={usta.id}>
          <button type="button" onClick={() => onPick(usta)} className="flex min-h-12 w-full items-center justify-between gap-3 px-3.5 py-1.5 text-left hover:bg-line/60">
            <span className="min-w-0">
              <span className="block truncate font-medium text-ink">{usta.first_name} {usta.last_name}</span>
              <span className="num block text-small text-muted">{formatPhone(usta.phone)}</span>
            </span>
            <LevelBadge name={usta.level_name} />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Ustani ro'yxatdan yoki ism va telefon bo'yicha qidirib tanlash. `optional`: ro'yxat faqat qidirilganda chiqadi */
export function UstaPicker({ onPick, optional }: { onPick: (usta: Usta) => void; optional?: boolean }) {
  const { state, params } = useList({ pageSize: RESULTS });
  return (
    <div>
      <Input
        label={optional ? "Usta (ixtiyoriy)" : "Usta"}
        icon={Search}
        placeholder="Ism yoki telefon"
        autoComplete="off"
        value={state.search}
        onChange={(event) => state.setSearch(event.target.value)}
      />
      {(!optional || state.search.trim()) && <Results query={{ search: params.search, limit: params.limit }} onPick={onPick} />}
    </div>
  );
}
