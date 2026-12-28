"use client";

import { Button } from "@/components/ui/button";
import { api } from "@/lib/api/client";
import type { Lead } from "@/lib/api/types";
import { LEAD_STATUS } from "@/lib/domain/labels";
import { useAction } from "@/lib/use-action";

/** Zakaz ochilguncha holatni operator belgilaydi, keyin uni zakazning o'zi o'zgartiradi */
const MANUAL = ["contacted", "lost"] as const;

export function LeadActions({ lead }: { lead: Lead }) {
  const { run, pending } = useAction();
  if (lead.status === "ordered" || lead.status === "completed") return null;
  const params = { path: { lead_id: lead.id } };
  return MANUAL.filter((status) => status !== lead.status).toReversed().map((status) => (
    <Button
      key={status}
      variant={status === "lost" ? "danger" : "secondary"}
      disabled={pending}
      onClick={() => run(() => api.PATCH("/api/v1/staff/leads/{lead_id}", { params, body: { status } }), `Holat: ${LEAD_STATUS[status].text}`)}
    >
      {LEAD_STATUS[status].text}
    </Button>
  ));
}
