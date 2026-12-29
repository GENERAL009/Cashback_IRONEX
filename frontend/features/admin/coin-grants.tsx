"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { HandCoins } from "lucide-react";
import { useState } from "react";
import { CoinAmount } from "@/components/brand/coin";
import { LevelBadge } from "@/components/brand/level";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CompactSelect } from "@/components/ui/compact-select";
import { type Column, ServerTable } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/page-header";
import { SearchBar } from "@/components/ui/search-bar";
import { Tabs } from "@/components/ui/tabs";
import { Toolbar } from "@/components/ui/toolbar";
import { $api } from "@/lib/api/query";
import type { CoinGrant, OrderingOf, UstaDetail } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { formatDate, formatPhone, formatSigned } from "@/lib/format";
import { monthRange, recentPeriods } from "@/lib/period";
import { useList } from "@/lib/use-list";
import { CoinGrantForm, type GrantMode } from "./coin-grant-form";
import { UstaDetailsModal } from "./usta-details";
import { UstaPicker } from "./usta-picker";

type Ordering = OrderingOf<"/api/v1/staff/coin-grants">;

const COLUMNS: Column<CoinGrant, Ordering>[] = [
  {
    key: "usta", header: "Usta", cell: (grant) => (
      <>
        <span className="block font-medium">{grant.usta_name}</span>
        <span className="num hidden text-small text-muted @min-[590px]:block">{formatPhone(grant.usta_phone)}</span>
        <span className="block text-small text-muted @min-[590px]:hidden">{grant.reason}</span>
      </>
    ),
  },
  { key: "coins", header: "Coin", align: "right", ordering: "amount", cell: (grant) => <span className={cn("num font-semibold", grant.amount > 0 && "text-success")}>{formatSigned(grant.amount)}</span> },
  { key: "reason", header: "Sabab", from: 590, wrap: true, cell: (grant) => <span className="text-muted">{grant.reason}</span> },
  { key: "author", header: "Kim berdi", from: 760, cell: (grant) => grant.created_by_name },
  { key: "date", header: "Sana", align: "right", from: 340, ordering: "created_at", cell: (grant) => <span className="num text-muted">{formatDate(grant.created_at)}</span> },
];

function ChosenUsta({ usta, onChange }: { usta: UstaDetail; onChange: () => void }) {
  const name = `${usta.first_name} ${usta.last_name}`;
  return (
    <section aria-label="Tanlangan usta" className="mb-4 rounded-md border border-gold/45 bg-gold/8 p-3.5">
      <div className="flex items-center gap-3">
        <Avatar name={name} level={usta.level_name} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{name}</p>
          <p className="num text-small text-muted">{formatPhone(usta.phone)}</p>
        </div>
        <Button size="sm" variant="ghost" onClick={onChange}>Boshqasi</Button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-small">
        <CoinAmount amount={usta.coin_balance} />
        <LevelBadge name={usta.level_name} />
      </div>
      {usta.status === "blocked" && <p className="mt-3 text-small text-error">Bu usta bloklangan, kabinetiga kira olmaydi.</p>}
    </section>
  );
}

function History({ usta }: { usta?: UstaDetail }) {
  const [months] = useState(() => recentPeriods());
  const [period, setPeriod] = useState("");
  const [opened, setOpened] = useState<CoinGrant | null>(null);
  const { state, params } = useList({ filters: { usta_id: usta?.id ?? "", ...monthRange(period) }, ordering: "-created_at" as Ordering });
  const query = $api.useQuery("get", "/api/v1/staff/coin-grants", { params: { query: params } }, { placeholderData: keepPreviousData });

  return (
    <Card title={usta ? `${usta.first_name} ${usta.last_name}: berilgan coinlar` : "Berilgan coinlar"} flush>
      <Toolbar>
        {!usta && <SearchBar label="Usta yoki telefon" value={state.search} onChange={state.setSearch} />}
        <CompactSelect label="Oy" emptyLabel="Barcha oylar" options={months} value={period} onChange={setPeriod} />
      </Toolbar>
      <ServerTable
        caption="Berilgan coinlar"
        query={query}
        list={state}
        columns={COLUMNS}
        rowKey={(grant) => grant.id}
        onSelect={setOpened}
        emptyIcon={HandCoins}
        emptyTitle="Hali coin berilmagan"
        emptyText="Har bir berilgan coin sababi bilan shu yerda qoladi."
      />
      {opened && <UstaDetailsModal usta={{ id: opened.usta_id, name: opened.usta_name }} onClose={() => setOpened(null)} />}
    </Card>
  );
}

export function CoinGrants({ initialUstaId }: { initialUstaId: string | null }) {
  const [ustaId, setUstaId] = useState(initialUstaId);
  const [mode, setMode] = useState<GrantMode>("give");
  const { data: usta } = $api.useQuery("get", "/api/v1/staff/ustas/{usta_id}", { params: { path: { usta_id: ustaId ?? "" } } }, { enabled: ustaId !== null });

  return (
    <>
      <PageHeader title="Coin berish" subtitle="Ustani tanlang, coin uning hamyoniga darhol tushadi" />
      <div className="grid items-start gap-4 lg:gap-6 xl:grid-cols-[23rem_1fr]">
        <Card className="border-t-2 border-t-gold">
          <Tabs label="Amal" value={mode} onChange={setMode} fill tabs={[{ key: "give", label: "Berish" }, { key: "take", label: "Qaytarib olish" }]}>
            {usta ? (
              <>
                <ChosenUsta usta={usta} onChange={() => setUstaId(null)} />
                <CoinGrantForm key={`${usta.id} ${mode}`} usta={usta} mode={mode} onDone={() => setUstaId(null)} />
              </>
            ) : <UstaPicker onPick={({ id }) => setUstaId(id)} />}
          </Tabs>
        </Card>
        <History usta={usta} />
      </div>
    </>
  );
}
