"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Input, PhoneInput, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { PhoneLink } from "@/components/ui/phone-link";
import { StatusBadge } from "@/components/ui/status-badge";
import { Tabs } from "@/components/ui/tabs";
import { addStaff, setStaffStatus } from "@/lib/demo/actions";
import { useDemo } from "@/lib/demo/store";
import { STAFF_ROLE, USTA_STATUS } from "@/lib/domain/labels";
import type { AuditEntry, StaffUser } from "@/lib/domain/types";
import { formatDateTime } from "@/lib/format";
import { toOptions } from "@/lib/search";
import { useAction } from "@/lib/use-action";
import { isPhone, PHONE_ERROR, useForm } from "@/lib/use-form";

const EMPTY = { name: "", phone: "", role: "operator" as StaffUser["role"] };

function validate({ name, phone }: typeof EMPTY) {
  return {
    ...(name.trim().length < 3 && { name: "Ism va familiyani kiriting" }),
    ...(!isPhone(phone) && { phone: PHONE_ERROR }),
  };
}

function StaffFormModal({ onClose }: { onClose: () => void }) {
  const { values, errors, set, handle } = useForm(EMPTY, validate);
  const { run, pending } = useAction();
  const submit = handle(async (input) => {
    if (await run(() => addStaff({ ...input, name: input.name.trim() }), "Xodim qo'shildi")) onClose();
  });
  return (
    <Modal open onClose={onClose} title="Yangi xodim" size="sm" footer={<><Button variant="ghost" onClick={onClose}>Bekor qilish</Button><Button loading={pending} onClick={() => submit()}>Qo'shish</Button></>}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Input label="Ism va familiya" value={values.name} error={errors.name} onChange={(event) => set("name", event.target.value)} />
        <PhoneInput label="Telefon" value={values.phone} error={errors.phone} onChange={(phone) => set("phone", phone)} />
        <Select label="Roli" options={toOptions(STAFF_ROLE)} value={values.role} hint={values.role === "admin" ? "Foiz, ruletka va promokodlarni o'zgartira oladi" : "Ariza, zakaz va sovg'alar bilan ishlaydi"} onChange={(event) => set("role", event.target.value as StaffUser["role"])} />
        <button type="submit" hidden aria-hidden />
      </form>
    </Modal>
  );
}

const AUDIT_COLUMNS: Column<AuditEntry>[] = [
  { key: "time", header: "Vaqt", sort: (entry) => entry.createdAt, cell: (entry) => <span className="num text-muted">{formatDateTime(entry.createdAt)}</span> },
  { key: "actor", header: "Xodim", from: "sm", sort: (entry) => entry.actor, cell: (entry) => entry.actor },
  { key: "action", header: "Amal", cell: (entry) => <span className="font-medium">{entry.action}</span> },
  { key: "object", header: "Nima", from: "md", wrap: true, cell: (entry) => <span className="text-muted">{entry.object}</span> },
];

function StaffTable() {
  const staff = useDemo((state) => state.staff);
  const [changing, setChanging] = useState<StaffUser | null>(null);
  const blocking = changing?.status === "active";

  const columns: Column<StaffUser>[] = [
    { key: "name", header: "Xodim", sort: (user) => user.name, cell: (user) => <span className="flex items-center gap-3 font-medium"><Avatar name={user.name} className="size-9 text-small" />{user.name}</span> },
    { key: "phone", header: "Telefon", from: "md", cell: (user) => <PhoneLink phone={user.phone} /> },
    { key: "role", header: "Roli", from: "sm", sort: (user) => user.role, cell: (user) => STAFF_ROLE[user.role] },
    { key: "status", header: "Holat", cell: (user) => <StatusBadge tone={USTA_STATUS[user.status].tone}>{USTA_STATUS[user.status].text}</StatusBadge> },
    { key: "actions", header: "", align: "right", cell: (user) => <Button size="sm" variant={user.status === "active" ? "danger" : "secondary"} onClick={() => setChanging(user)}>{user.status === "active" ? "Bloklash" : "Faollashtirish"}</Button> },
  ];

  return (
    <Card flush>
      <DataTable caption="Xodimlar" columns={columns} rows={staff} rowKey={(user) => user.id} />
      <ConfirmationDialog
        open={changing !== null}
        onClose={() => setChanging(null)}
        title={blocking ? "Xodimni bloklaysizmi?" : "Xodimni faollashtirasizmi?"}
        description={blocking ? `${changing?.name} adminkaga kira olmaydi, ochiq sessiyalari yopiladi.` : `${changing?.name} yana adminkaga kira oladi.`}
        confirmLabel={blocking ? "Bloklash" : "Faollashtirish"}
        danger={blocking}
        success={blocking ? "Xodim bloklandi" : "Xodim faollashtirildi"}
        onConfirm={() => setStaffStatus(changing!.id, blocking ? "blocked" : "active")}
      />
    </Card>
  );
}

export function StaffUsers() {
  const audit = useDemo((state) => state.audit);
  const [tab, setTab] = useState<"staff" | "audit">("staff");
  const [adding, setAdding] = useState(false);
  return (
    <>
      <PageHeader title="Xodimlar" actions={<Button onClick={() => setAdding(true)}><Plus className="size-4.5" aria-hidden />Yangi xodim</Button>} />
      <Tabs label="Xodimlar bo'limi" value={tab} onChange={setTab} tabs={[{ key: "staff", label: "Xodimlar" }, { key: "audit", label: "Amallar jurnali" }]}>
        {tab === "staff"
          ? <StaffTable />
          : <Card flush><DataTable caption="Amallar jurnali" columns={AUDIT_COLUMNS} rows={audit} rowKey={(entry) => entry.id} /></Card>}
      </Tabs>
      {adding && <StaffFormModal onClose={() => setAdding(false)} />}
    </>
  );
}
