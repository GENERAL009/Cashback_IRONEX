"use client";

import { UsersRound } from "lucide-react";
import { useState } from "react";
import { UstaHeader } from "@/components/layout/usta-header";
import { Card } from "@/components/ui/card";
import { FilterSelect } from "@/components/ui/filter-select";
import { SearchBar } from "@/components/ui/search-bar";
import { EmptyState } from "@/components/ui/states";
import { CLIENT_STATUS } from "@/lib/domain/labels";
import { ClientDetails } from "./client-details";
import { NewClientButton } from "./client-form";
import { ClientRow } from "./client-row";
import { useMyClients } from "./use-my-clients";

const STATUS_OPTIONS = Object.entries(CLIENT_STATUS).map(([value, { text }]) => ({ value, label: text }));

export function MyClients() {
  const all = useMyClients();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const text = query.trim().toLowerCase();
  const digits = query.replace(/\D/g, "");
  const visible = all.filter(({ client }) =>
    (!status || client.status === status) &&
    (!text || client.name.toLowerCase().includes(text) || (digits.length > 2 && client.phone.includes(digits))));

  return (
    <>
      <UstaHeader title="Mijozlarim" back="/kabinet" />
      <div className="space-y-4 pt-1">
        <NewClientButton label="Yangi mijoz" className="w-full sm:w-auto" />
        <div className="flex flex-wrap gap-3">
          <SearchBar label="Ism yoki telefon" value={query} onChange={setQuery} />
          <FilterSelect label="Holat" allLabel="Barcha holatlar" options={STATUS_OPTIONS} value={status} onChange={setStatus} />
        </div>
        <Card flush>
          {visible.length ? (
            <ul className="divide-y divide-line">
              {visible.map(({ client, coins }) => (
                <li key={client.id}><ClientRow client={client} coins={coins} onOpen={() => setOpenId(client.id)} /></li>
              ))}
            </ul>
          ) : <EmptyState icon={UsersRound} title="Mijoz topilmadi" text="Qidiruvni o'zgartiring yoki yangi mijoz yozdiring." />}
        </Card>
      </div>
      <ClientDetails item={all.find(({ client }) => client.id === openId)} onClose={() => setOpenId(null)} />
    </>
  );
}
