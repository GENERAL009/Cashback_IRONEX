"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { Ban, CircleCheck, Coins, Eye, PencilLine } from "lucide-react";
import { useState } from "react";
import { CoinAmount } from "@/components/brand/coin";
import { LevelBadge } from "@/components/brand/level";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CompactSelect } from "@/components/ui/compact-select";
import { type Column, ServerTable } from "@/components/ui/data-table";
import { DropdownMenu, type MenuItem } from "@/components/ui/dropdown-menu";
import { PageHeader } from "@/components/ui/page-header";
import { PhoneLink } from "@/components/ui/phone-link";
import { ReasonDialog } from "@/components/ui/reason-dialog";
import { SearchBar } from "@/components/ui/search-bar";
import { StatusBadge } from "@/components/ui/status-badge";
import { Toolbar } from "@/components/ui/toolbar";
import { api } from "@/lib/api/client";
import { $api } from "@/lib/api/query";
import { useSession } from "@/lib/api/session";
import type { OrderingOf, Usta, UserStatus } from "@/lib/api/types";
import { optionsOf, REGION_OPTIONS, USER_STATUS } from "@/lib/domain/labels";
import { formatDate, formatNumber, formatRate } from "@/lib/format";
import { useList } from "@/lib/use-list";
import { CoinAdjustmentDialog } from "./coin-adjustment";
import { toOptions, useLevels } from "./lists";
import { UstaDetailsModal } from "./usta-details";
import { UstaFormModal } from "./usta-form";

type Ordering = OrderingOf<"/api/v1/staff/ustas">;
type Dialog = { kind: "view" | "edit" | "coins" | "status"; usta: Usta };

const nameOf = (usta: Usta) => `${usta.first_name} ${usta.last_name}`;

const COLUMNS: Column<Usta, Ordering>[] = [
  { key: "name", header: "Usta", ordering: "first_name", cell: (usta) => <span className="flex items-center gap-3 font-medium"><Avatar name={nameOf(usta)} level={usta.level_name} className="size-9 text-small" />{nameOf(usta)}</span> },
  { key: "phone", header: "Telefon", from: 900, cell: (usta) => <PhoneLink phone={usta.phone} /> },
  { key: "level", header: "Daraja", from: 590, ordering: "level", cell: (usta) => <LevelBadge name={usta.level_name} /> },
  { key: "rate", header: "Foiz", align: "right", from: 960, cell: (usta) => <span className="num">{formatRate(usta.personal_rate_bps ?? usta.rate_bps ?? 0)}</span> },
  { key: "ball", header: "Ball", align: "right", from: 700, ordering: "ball", cell: (usta) => <span className="num">{formatNumber(usta.ball)}</span> },
  { key: "balance", header: "Balans", align: "right", from: 700, ordering: "coin_balance", cell: (usta) => <CoinAmount amount={usta.coin_balance} /> },
  { key: "pending", header: "Kutilmoqda", align: "right", from: 1120, cell: (usta) => <span className="num text-muted">{formatNumber(usta.coin_pending)}</span> },
  { key: "registered", header: "Sana", align: "right", from: 1120, ordering: "created_at", cell: (usta) => <span className="num text-muted">{formatDate(usta.created_at)}</span> },
  { key: "status", header: "Holat", from: 340, cell: (usta) => <StatusBadge {...USER_STATUS[usta.status]} /> },
];

function StatusDialog({ usta, onClose }: { usta: Usta; onClose: () => void }) {
  const blocking = usta.status === "active";
  const params = { path: { usta_id: usta.id } };
  return (
    <ReasonDialog
      onClose={onClose}
      title={blocking ? "Ustani bloklaysizmi?" : "Ustani faollashtirasizmi?"}
      description={blocking
        ? `${nameOf(usta)} kabinetga kira olmaydi va reytingda ko'rinmaydi. Coin va ballari saqlanadi.`
        : `${nameOf(usta)} yana kabinetga kira oladi.`}
      confirmLabel={blocking ? "Bloklash" : "Faollashtirish"}
      danger={blocking}
      success={blocking ? "Usta bloklandi" : "Usta faollashtirildi"}
      onConfirm={(reason) => blocking
        ? api.POST("/api/v1/staff/ustas/{usta_id}/block", { params, body: { reason } })
        : api.POST("/api/v1/staff/ustas/{usta_id}/unblock", { params, body: { reason } })}
    />
  );
}

export function Ustas() {
  const { isAdmin } = useSession();
  const [level_id, setLevel] = useState("");
  const [status, setStatus] = useState<UserStatus | "">("");
  const [region, setRegion] = useState("");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const { state, params } = useList({ filters: { level_id, status, region }, ordering: "-created_at" as Ordering });
  const query = $api.useQuery("get", "/api/v1/staff/ustas", { params: { query: params } }, { placeholderData: keepPreviousData });
  const { data: levels = [] } = useLevels();
  const close = () => setDialog(null);

  /** Pul va huquqqa tegishli amallar faqat adminda: server ham shunday tekshiradi */
  const menuOf = (usta: Usta): MenuItem[] => [
    { label: "Batafsil", icon: Eye, onSelect: () => setDialog({ kind: "view", usta }) },
    { label: "Tahrirlash", icon: PencilLine, onSelect: () => setDialog({ kind: "edit", usta }) },
    { label: "Coinni tuzatish", icon: Coins, onSelect: () => setDialog({ kind: "coins", usta }) },
    usta.status === "active"
      ? { label: "Bloklash", icon: Ban, danger: true, onSelect: () => setDialog({ kind: "status", usta }) }
      : { label: "Faollashtirish", icon: CircleCheck, onSelect: () => setDialog({ kind: "status", usta }) },
  ];

  const columns: Column<Usta, Ordering>[] = isAdmin
    ? [...COLUMNS, { key: "actions", header: "", align: "right", cell: (usta) => <DropdownMenu label={`${nameOf(usta)}: amallar`} items={menuOf(usta)} /> }]
    : COLUMNS;

  return (
    <>
      <PageHeader title="Ustalar" subtitle={query.data && `${formatNumber(query.data.count)} ta usta`} />
      <Card flush>
        <Toolbar>
          <SearchBar label="Ism yoki telefon" value={state.search} onChange={state.setSearch} />
          <CompactSelect label="Daraja" emptyLabel="Barcha darajalar" options={toOptions(levels)} value={level_id} onChange={setLevel} />
          <CompactSelect label="Holat" emptyLabel="Barcha holatlar" options={optionsOf(USER_STATUS)} value={status} onChange={setStatus} />
          <CompactSelect label="Hudud" emptyLabel="Barcha hududlar" options={REGION_OPTIONS} value={region} onChange={setRegion} />
        </Toolbar>
        <ServerTable caption="Ustalar" query={query} list={state} columns={columns} rowKey={(usta) => usta.id} onSelect={(usta) => setDialog({ kind: "view", usta })} />
      </Card>
      {dialog?.kind === "view" && (
        <UstaDetailsModal
          usta={{ id: dialog.usta.id, name: nameOf(dialog.usta) }}
          onClose={close}
          footer={isAdmin && (
            <>
              <Button variant="secondary" onClick={() => setDialog({ kind: "edit", usta: dialog.usta })}>Tahrirlash</Button>
              <Button variant={dialog.usta.status === "active" ? "danger" : "primary"} onClick={() => setDialog({ kind: "status", usta: dialog.usta })}>
                {dialog.usta.status === "active" ? "Bloklash" : "Faollashtirish"}
              </Button>
            </>
          )}
        />
      )}
      {dialog?.kind === "edit" && <UstaFormModal usta={dialog.usta} onClose={close} />}
      {dialog?.kind === "coins" && <CoinAdjustmentDialog usta={dialog.usta} onClose={close} />}
      {dialog?.kind === "status" && <StatusDialog usta={dialog.usta} onClose={close} />}
    </>
  );
}
