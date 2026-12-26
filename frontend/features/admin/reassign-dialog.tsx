"use client";

import { useState } from "react";
import { Checkbox } from "@/components/ui/field";
import { ReasonDialog } from "@/components/ui/reason-dialog";
import { api } from "@/lib/api/client";
import type { StaffLead, Usta } from "@/lib/api/types";
import { UstaPicker } from "./usta-picker";

/** Mijozning kelgusi zakazlari qaysi ustaga yozilishini admin o'zgartiradi */
export function ReassignDialog({ lead, onClose }: { lead: StaffLead; onClose: () => void }) {
  const [usta, setUsta] = useState<Usta | null>(null);
  const [withOrders, setWithOrders] = useState(false);
  return (
    <ReasonDialog
      onClose={onClose}
      title="Ustasini almashtirish"
      description={`${lead.client_name}, hozir: ${lead.usta_name ?? "biriktirilmagan"}. Usta tanlanmasa, mijoz ustasiz qoladi.`}
      confirmLabel="Saqlash"
      success="Mijozning ustasi o'zgardi"
      onConfirm={(reason) => api.POST("/api/v1/staff/clients/{client_id}/reassign", {
        params: { path: { client_id: lead.client_id } },
        body: { usta_id: usta?.id ?? null, reason, include_open_orders: withOrders },
      })}
    >
      <UstaPicker label="Yangi usta" value={usta} onChange={setUsta} />
      <Checkbox label="Ochiq zakazlari ham o'tsin" checked={withOrders} onChange={(event) => setWithOrders(event.target.checked)} />
    </ReasonDialog>
  );
}
