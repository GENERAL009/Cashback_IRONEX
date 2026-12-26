"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { UsersRound } from "lucide-react";
import { useState } from "react";
import { UstaHeader } from "@/components/layout/usta-header";
import { Card } from "@/components/ui/card";
import { CompactSelect } from "@/components/ui/compact-select";
import { SearchBar } from "@/components/ui/search-bar";
import { ServerList } from "@/components/ui/server-list";
import { EmptyState } from "@/components/ui/states";
import { $api } from "@/lib/api/query";
import type { Lead, LeadStatus } from "@/lib/api/types";
import { LEAD_STATUS, optionsOf } from "@/lib/domain/labels";
import { useList } from "@/lib/use-list";
import { ClientDetails } from "./client-details";
import { NewClientButton } from "./client-form";
import { ClientRow } from "./client-row";

const STATUS_OPTIONS = optionsOf(LEAD_STATUS);

export function MyClients() {
  const [status, setStatus] = useState<LeadStatus | "">("");
  const [opened, setOpened] = useState<Lead | null>(null);
  const { state, params } = useList({ filters: { status } });
  const query = $api.useQuery("get", "/api/v1/usta/leads", { params: { query: params } }, { placeholderData: keepPreviousData });
  const filtered = Boolean(status || state.search);

  return (
    <>
      <UstaHeader title="Mijozlarim" back="/kabinet" />
      <div className="space-y-4 pt-1">
        <NewClientButton label="Yangi mijoz" className="w-full sm:w-auto" />
        <div className="flex flex-wrap gap-3">
          <SearchBar label="Ism yoki telefon" value={state.search} onChange={state.setSearch} />
          <CompactSelect label="Holat" emptyLabel="Barcha holatlar" options={STATUS_OPTIONS} value={status} onChange={setStatus} />
        </div>
        <Card flush>
          <ServerList
            query={query}
            list={state}
            empty={filtered
              ? <EmptyState icon={UsersRound} title="Mijoz topilmadi" text="Qidiruv yoki filtrni o'zgartirib ko'ring." />
              : <EmptyState icon={UsersRound} title="Hali mijoz yo'q" text="Birinchi mijozingizni yozdiring, zakazi bajarilsa cashback olasiz." />}
          >
            {(leads) => (
              <ul className="divide-y divide-line">
                {leads.map((lead) => <li key={lead.id}><ClientRow lead={lead} onOpen={() => setOpened(lead)} /></li>)}
              </ul>
            )}
          </ServerList>
        </Card>
      </div>
      {opened && <ClientDetails lead={opened} onClose={() => setOpened(null)} />}
    </>
  );
}
