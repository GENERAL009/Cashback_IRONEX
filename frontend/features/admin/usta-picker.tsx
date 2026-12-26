"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { LevelBadge } from "@/components/brand/level";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { $api } from "@/lib/api/query";
import type { Usta } from "@/lib/api/types";
import { formatPhone } from "@/lib/format";
import { useList } from "@/lib/use-list";

const RESULTS = 5;
const nameOf = (usta: Usta) => `${usta.first_name} ${usta.last_name}`;

function Results({ query, onPick }: { query: { search?: string; limit: number }; onPick: (usta: Usta) => void }) {
  const { data } = $api.useQuery("get", "/api/v1/staff/ustas", { params: { query: { ...query, status: "active" } } });
  if (!data) return null;
  if (data.items.length === 0) return <p className="mt-2 text-small text-muted">Bunday usta topilmadi</p>;
  return (
    <ul className="mt-2 divide-y divide-line rounded-md border border-line bg-surface">
      {data.items.map((usta) => (
        <li key={usta.id}>
          <button type="button" onClick={() => onPick(usta)} className="flex min-h-12 w-full items-center justify-between gap-3 px-3.5 text-left hover:bg-line/60">
            <span className="min-w-0"><span className="block truncate font-medium text-ink">{nameOf(usta)}</span><span className="num block text-small text-muted">{formatPhone(usta.phone)}</span></span>
            <LevelBadge name={usta.level_name} />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Ustani ism yoki telefon bo'yicha qidirib tanlash */
export function UstaPicker({ label, value, onChange, error, hint }: {
  label: string; value: Usta | null; onChange: (usta: Usta | null) => void; error?: string; hint?: string;
}) {
  const { state, params } = useList({ pageSize: RESULTS });
  const [open, setOpen] = useState(false);

  if (value) {
    return (
      <div>
        <p className="mb-1.5 text-small font-medium text-muted">{label}</p>
        <div className="flex min-h-12 items-center justify-between gap-3 rounded-md border border-line bg-surface pl-3.5 pr-1">
          <span className="truncate font-medium text-ink">{nameOf(value)}</span>
          <Button size="sm" variant="ghost" onClick={() => onChange(null)}>O'zgartirish</Button>
        </div>
      </div>
    );
  }
  return (
    <div>
      <Input
        label={label}
        icon={Search}
        placeholder="Ism yoki telefon"
        autoComplete="off"
        value={state.search}
        error={error}
        hint={hint}
        onFocus={() => setOpen(true)}
        onChange={(event) => state.setSearch(event.target.value)}
      />
      {open && <Results query={{ search: params.search, limit: params.limit }} onPick={onChange} />}
    </div>
  );
}
