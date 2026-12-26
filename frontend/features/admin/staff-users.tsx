"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { Ban, CircleCheck, KeyRound, PencilLine, Plus } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { type Column, ServerTable } from "@/components/ui/data-table";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { PageHeader } from "@/components/ui/page-header";
import { PhoneLink } from "@/components/ui/phone-link";
import { SearchBar } from "@/components/ui/search-bar";
import { StatusBadge } from "@/components/ui/status-badge";
import { Tabs } from "@/components/ui/tabs";
import { Toolbar } from "@/components/ui/toolbar";
import { api } from "@/lib/api/client";
import { $api } from "@/lib/api/query";
import { useSession } from "@/lib/api/session";
import type { StaffRole, StaffUser } from "@/lib/api/types";
import { STAFF_ROLE, USER_STATUS } from "@/lib/domain/labels";
import { formatDateTime } from "@/lib/format";
import { useList } from "@/lib/use-list";
import { AuditLog } from "./audit-log";
import { StaffFormModal } from "./staff-form";

/** Tizim o'rnatilganda ochilgan birinchi adminning ismi bo'lmasligi mumkin */
const nameOf = ({ full_name }: StaffUser) => full_name || "Ismsiz xodim";

type Dialog = { kind: "edit" | "status" | "totp"; user: StaffUser };

function StatusDialog({ user, onClose }: { user: StaffUser; onClose: () => void }) {
  const blocking = user.status === "active";
  return (
    <ConfirmationDialog
      open
      onClose={onClose}
      title={blocking ? "Xodimni bloklaysizmi?" : "Xodimni faollashtirasizmi?"}
      description={blocking ? `${nameOf(user)} adminkaga kira olmaydi, ochiq sessiyalari yopiladi.` : `${nameOf(user)} yana adminkaga kira oladi.`}
      confirmLabel={blocking ? "Bloklash" : "Faollashtirish"}
      danger={blocking}
      success={blocking ? "Xodim bloklandi" : "Xodim faollashtirildi"}
      onConfirm={() => api.PATCH("/api/v1/staff/users/{user_id}", { params: { path: { user_id: user.id } }, body: { status: blocking ? "blocked" : "active" } })}
    />
  );
}

function TotpDialog({ user, onClose }: { user: StaffUser; onClose: () => void }) {
  return (
    <ConfirmationDialog
      open
      onClose={onClose}
      title="Ikkinchi kodni o'chirasizmi?"
      description={`${nameOf(user)} telefonini yo'qotgan bo'lsa kerak bo'ladi. U autentifikatorni qaytadan ulaydi.`}
      confirmLabel="O'chirish"
      danger
      success="Ikkinchi kod o'chirildi"
      onConfirm={() => api.POST("/api/v1/staff/users/{user_id}/reset-totp", { params: { path: { user_id: user.id } } })}
    />
  );
}

function StaffTable() {
  const { user: me } = useSession();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const { state, params } = useList();
  const query = $api.useQuery("get", "/api/v1/staff/users", { params: { query: params } }, { placeholderData: keepPreviousData });
  const close = () => setDialog(null);

  const columns: Column<StaffUser>[] = [
    { key: "name", header: "Xodim", cell: (user) => <span className="flex items-center gap-3 font-medium"><Avatar name={nameOf(user)} className="size-9 text-small" />{nameOf(user)}</span> },
    { key: "phone", header: "Telefon", from: 700, cell: (user) => <PhoneLink phone={user.phone} /> },
    { key: "role", header: "Roli", from: 590, cell: (user) => STAFF_ROLE[user.role as StaffRole] },
    { key: "totp", header: "Ikkinchi kod", from: 760, cell: (user) => <span className={user.totp_enabled ? "text-success" : "text-muted"}>{user.totp_enabled ? "Yoqilgan" : "Yoqilmagan"}</span> },
    { key: "login", header: "Oxirgi kirish", from: 960, cell: (user) => <span className="num text-muted">{user.last_login ? formatDateTime(user.last_login) : "Kirmagan"}</span> },
    { key: "status", header: "Holat", cell: (user) => <StatusBadge {...USER_STATUS[user.status]} /> },
    {
      key: "actions", header: "", align: "right", cell: (user) => (
        <DropdownMenu
          label={`${nameOf(user)}: amallar`}
          items={[
            { label: "Tahrirlash", icon: PencilLine, onSelect: () => setDialog({ kind: "edit", user }) },
            ...(user.totp_enabled ? [{ label: "Ikkinchi kodni o'chirish", icon: KeyRound, onSelect: () => setDialog({ kind: "totp", user }) }] : []),
            // Admin o'zini bloklab, tizimdan chiqib qolmasin
            ...(user.id === me?.id ? [] : [user.status === "active"
              ? { label: "Bloklash", icon: Ban, danger: true, onSelect: () => setDialog({ kind: "status", user }) }
              : { label: "Faollashtirish", icon: CircleCheck, onSelect: () => setDialog({ kind: "status", user }) }]),
          ]}
        />
      ),
    },
  ];

  return (
    <Card flush>
      <Toolbar><SearchBar label="Ism yoki telefon" value={state.search} onChange={state.setSearch} /></Toolbar>
      <ServerTable caption="Xodimlar" query={query} list={state} columns={columns} rowKey={(user) => user.id} />
      {dialog?.kind === "edit" && <StaffFormModal user={dialog.user} onClose={close} />}
      {dialog?.kind === "status" && <StatusDialog user={dialog.user} onClose={close} />}
      {dialog?.kind === "totp" && <TotpDialog user={dialog.user} onClose={close} />}
    </Card>
  );
}

export function StaffUsers() {
  const [tab, setTab] = useState<"staff" | "audit">("staff");
  const [adding, setAdding] = useState(false);
  return (
    <>
      <PageHeader title="Xodimlar" actions={<Button onClick={() => setAdding(true)}><Plus className="size-4.5" aria-hidden />Yangi xodim</Button>} />
      <Tabs label="Xodimlar bo'limi" value={tab} onChange={setTab} tabs={[{ key: "staff", label: "Xodimlar" }, { key: "audit", label: "Amallar jurnali" }]}>
        {tab === "staff" ? <StaffTable /> : <AuditLog />}
      </Tabs>
      {adding && <StaffFormModal onClose={() => setAdding(false)} />}
    </>
  );
}
