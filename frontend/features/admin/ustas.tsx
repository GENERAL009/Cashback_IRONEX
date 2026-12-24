"use client";

import { Ban, CircleCheck, Eye } from "lucide-react";
import { useState } from "react";
import { CoinAmount } from "@/components/brand/coin";
import { LevelBadge } from "@/components/brand/level";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { type Column, DataTable } from "@/components/ui/data-table";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { FilterSelect } from "@/components/ui/filter-select";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { PhoneLink } from "@/components/ui/phone-link";
import { SearchBar } from "@/components/ui/search-bar";
import { StatusBadge } from "@/components/ui/status-badge";
import { Toolbar } from "@/components/ui/toolbar";
import { setUstaStatus } from "@/lib/demo/actions";
import { useDemo } from "@/lib/demo/store";
import { REGIONS, USTA_STATUS } from "@/lib/domain/labels";
import { findLevel } from "@/lib/domain/rules";
import type { Usta } from "@/lib/domain/types";
import { formatDate, formatNumber, formatRate } from "@/lib/format";
import { matches, toOptions } from "@/lib/search";
import { UstaDetails } from "./usta-details";

export function Ustas() {
  const ustas = useDemo((state) => state.ustas);
  const levels = useDemo((state) => state.levels);
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState("");
  const [status, setStatus] = useState("");
  const [region, setRegion] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [changing, setChanging] = useState<Usta | null>(null);

  const opened = ustas.find((usta) => usta.id === openId);
  const visible = ustas.filter((usta) =>
    (!level || usta.level === level) &&
    (!status || usta.status === status) &&
    (!region || usta.region === region) &&
    matches(query, [usta.name], usta.phone));

  const columns: Column<Usta>[] = [
    { key: "name", header: "Usta", sort: (usta) => usta.name, cell: (usta) => <span className="flex items-center gap-3 font-medium"><Avatar name={usta.name} level={usta.level} className="size-9 text-small" />{usta.name}</span> },
    { key: "phone", header: "Telefon", from: "lg", cell: (usta) => <PhoneLink phone={usta.phone} /> },
    { key: "level", header: "Daraja", from: "sm", sort: (usta) => levels.findIndex(({ key }) => key === usta.level), cell: (usta) => <LevelBadge level={usta.level} /> },
    { key: "rate", header: "Foiz", align: "right", from: "xl", cell: (usta) => <span className="num">{formatRate(findLevel(levels, usta.level).rateBps)}</span> },
    { key: "ball", header: "Ball", align: "right", from: "md", sort: (usta) => usta.ball, cell: (usta) => <span className="num">{formatNumber(usta.ball)}</span> },
    { key: "balance", header: "Balans", align: "right", from: "md", sort: (usta) => usta.balance, cell: (usta) => <CoinAmount amount={usta.balance} /> },
    { key: "pending", header: "Kutilmoqda", align: "right", from: "xl", sort: (usta) => usta.pending, cell: (usta) => <span className="num text-muted">{formatNumber(usta.pending)}</span> },
    { key: "registered", header: "Sana", align: "right", from: "xl", sort: (usta) => usta.registeredAt, cell: (usta) => <span className="num text-muted">{formatDate(usta.registeredAt)}</span> },
    { key: "status", header: "Holat", cell: (usta) => <StatusBadge tone={USTA_STATUS[usta.status].tone}>{USTA_STATUS[usta.status].text}</StatusBadge> },
    {
      key: "actions", header: "", align: "right", cell: (usta) => (
        <DropdownMenu
          label={`${usta.name}: amallar`}
          items={[
            { label: "Batafsil", icon: Eye, onSelect: () => setOpenId(usta.id) },
            usta.status === "active"
              ? { label: "Bloklash", icon: Ban, danger: true, onSelect: () => setChanging(usta) }
              : { label: "Faollashtirish", icon: CircleCheck, onSelect: () => setChanging(usta) },
          ]}
        />
      ),
    },
  ];

  const blocking = changing?.status === "active";

  return (
    <>
      <PageHeader title="Ustalar" subtitle={`${ustas.length} ta usta, ${ustas.filter((usta) => usta.status === "active").length} tasi faol`} />
      <Card flush>
        <Toolbar>
          <SearchBar label="Ism yoki telefon" value={query} onChange={setQuery} />
          <FilterSelect label="Daraja" allLabel="Barcha darajalar" options={levels.map(({ key, name }) => ({ value: key, label: name }))} value={level} onChange={setLevel} />
          <FilterSelect label="Holat" allLabel="Barcha holatlar" options={toOptions(USTA_STATUS)} value={status} onChange={setStatus} />
          <FilterSelect label="Hudud" allLabel="Barcha hududlar" options={REGIONS.map((value) => ({ value, label: value }))} value={region} onChange={setRegion} />
        </Toolbar>
        <DataTable caption="Ustalar" columns={columns} rows={visible} rowKey={(usta) => usta.id} onSelect={(usta) => setOpenId(usta.id)} />
      </Card>
      <Modal
        open={opened !== undefined && changing === null}
        onClose={() => setOpenId(null)}
        title={opened?.name ?? ""}
        size="lg"
        footer={opened && (
          <Button variant={opened.status === "active" ? "danger" : "primary"} onClick={() => setChanging(opened)}>
            {opened.status === "active" ? "Bloklash" : "Faollashtirish"}
          </Button>
        )}
      >
        {opened && <UstaDetails usta={opened} levels={levels} />}
      </Modal>
      <ConfirmationDialog
        open={changing !== null}
        onClose={() => setChanging(null)}
        title={blocking ? "Ustani bloklaysizmi?" : "Ustani faollashtirasizmi?"}
        description={blocking
          ? `${changing?.name} kabinetga kira olmaydi va reytingda ko'rinmaydi. Coin va ballari saqlanadi.`
          : `${changing?.name} yana kabinetga kira oladi.`}
        confirmLabel={blocking ? "Bloklash" : "Faollashtirish"}
        danger={blocking}
        success={blocking ? "Usta bloklandi" : "Usta faollashtirildi"}
        onConfirm={() => setUstaStatus(changing!.id, blocking ? "blocked" : "active")}
      />
    </>
  );
}
