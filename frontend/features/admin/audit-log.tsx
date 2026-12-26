"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { CompactSelect } from "@/components/ui/compact-select";
import { type Column, ServerTable } from "@/components/ui/data-table";
import type { Option } from "@/components/ui/field";
import { Toolbar } from "@/components/ui/toolbar";
import { $api } from "@/lib/api/query";
import type { AuditEntry } from "@/lib/api/types";
import { formatDateTime } from "@/lib/format";
import { useList } from "@/lib/use-list";

/** Serverdagi amal kodlari (record(action=...)) */
const ACTIONS: Record<string, string> = {
  "application.claimed": "Arizani oldi",
  "application.released": "Arizani qaytardi",
  "application.no_answer": "Usta javob bermadi",
  "application.approved": "Arizani tasdiqladi",
  "application.rejected": "Arizani rad etdi",
  "usta.updated": "Usta ma'lumotini o'zgartirdi",
  "user.blocked": "Bloklandi",
  "user.unblocked": "Faollashtirildi",
  "user.password_reset": "Ustaga yangi parol berdi",
  "coins.granted": "Coin berdi yoki qaytarib oldi",
  "lead.updated": "So'rov holatini o'zgartirdi",
  "order.created": "Zakaz yaratdi",
  "order.updated": "Zakazni o'zgartirdi",
  "order.status_changed": "Zakaz holatini o'zgartirdi",
  "order.payment_added": "To'lov qo'shdi",
  "return.requested": "Qaytarish so'radi",
  "return.approved": "Qaytarishni tasdiqladi",
  "return.rejected": "Qaytarishni rad etdi",
  "gift.approved": "Sovg'a so'rovini tasdiqladi",
  "gift.rejected": "Sovg'a so'rovini rad etdi",
  "gift.ready": "Sovg'ani tayyor deb belgiladi",
  "gift.delivered": "Sovg'ani topshirdi",
  "gift.cancelled": "Sovg'a so'rovini bekor qildi",
  "gift.created": "Sovg'a qo'shdi",
  "gift.updated": "Sovg'ani o'zgartirdi",
  "gift.deleted": "Sovg'ani o'chirdi",
  "level.created": "Bosqich qo'shdi",
  "level.updated": "Bosqichni o'zgartirdi",
  "level.gifts_updated": "Bosqich sovg'asini o'zgartirdi",
  "rate.updated": "Mahsulot foizini o'zgartirdi",
  "promocode.created": "Promokod yaratdi",
  "promocode.updated": "Promokodni o'zgartirdi",
  "roulette.created": "Ruletkani sozladi",
  "roulette.activated": "Ruletkani yoqdi",
  "roulette.deactivated": "Ruletkani o'chirdi",
  "leaderboard.awarded": "Reyting mukofotini berdi",
  "setting.updated": "Sozlamani o'zgartirdi",
  "category.created": "Mahsulot turi qo'shdi",
  "category.updated": "Mahsulot turini o'zgartirdi",
  "user.created": "Xodim qo'shdi",
  "user.updated": "Xodimni o'zgartirdi",
  "user.password_changed": "Parolini almashtirdi",
  "user.totp_enabled": "Ikkinchi kodni yoqdi",
  "user.totp_reset": "Ikkinchi kodni o'chirdi",
};
/** Endi bajarilmaydigan, lekin eski yozuvlarda uchraydigan amallar */
const OLD_ACTIONS: Record<string, string> = {
  "wallet.adjusted": "Coinni tuzatdi",
  "client.reassigned": "Mijoz ustasini almashtirdi",
  "cashback.approved": "Cashbackni tasdiqladi",
  "cashback.rejected": "Cashbackni rad etdi",
};
const OPTIONS: Option[] = Object.entries(ACTIONS).map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label));

const COLUMNS: Column<AuditEntry>[] = [
  { key: "time", header: "Vaqt", cell: (entry) => <span className="num text-muted">{formatDateTime(entry.created_at)}</span> },
  { key: "actor", header: "Xodim", from: 590, cell: (entry) => entry.actor_name ?? <span className="text-muted">Tizim</span> },
  { key: "action", header: "Amal", wrap: true, cell: (entry) => <span className="font-medium">{ACTIONS[entry.action] ?? entry.action}</span> },
  { key: "object", header: "Nima", from: 760, wrap: true, cell: (entry) => <span className="text-muted">{entry.object_label}</span> },
];

export function AuditLog() {
  const [action, setAction] = useState("");
  const { state, params } = useList({ filters: { action }, pageSize: 20 });
  const query = $api.useQuery("get", "/api/v1/staff/audit-log", { params: { query: params } }, { placeholderData: keepPreviousData });
  return (
    <Card flush>
      <Toolbar>
        <CompactSelect label="Amal" emptyLabel="Barcha amallar" options={OPTIONS} value={action} onChange={setAction} />
      </Toolbar>
      <ServerTable caption="Amallar jurnali" query={query} list={state} columns={COLUMNS} rowKey={(entry) => entry.id} />
    </Card>
  );
}
