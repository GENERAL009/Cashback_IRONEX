import { TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { DetailList } from "@/components/ui/card";
import { PhoneLink } from "@/components/ui/phone-link";
import { StatusBadge } from "@/components/ui/status-badge";
import { APPLICATION_STATUS, VERIFICATION } from "@/lib/domain/labels";
import type { Application } from "@/lib/domain/types";
import { formatDateTime } from "@/lib/format";

const NEXT_STEP: Record<Application["verification"], string> = {
  telegram: "Raqam Telegram orqali tasdiqlangan. Qo'ng'iroq shart emas.",
  phone: "Qo'ng'iroq qilib ismi, hududi va ishini so'rang.",
  mismatch: "Telegramdagi raqam boshqa. Qo'ng'iroq qilib aniqlang.",
};

export function ApplicationDetails({ application }: { application: Application }) {
  const status = APPLICATION_STATUS[application.status];
  return (
    <>
      {application.status === "new" && (
        <p className="mb-3 flex gap-2.5 rounded-md border border-line bg-surface px-3.5 py-3 text-small text-muted">
          {application.verification === "mismatch" && <TriangleAlert className="size-4.5 shrink-0 text-gold" aria-hidden />}
          {NEXT_STEP[application.verification]}
        </p>
      )}
      <DetailList
        items={[
          ["Telefon", <PhoneLink key="phone" phone={application.phone} />],
          ...(application.telegramPhone ? [["Telegramdagi raqam", <PhoneLink key="telegram" phone={application.telegramPhone} />] as [string, ReactNode]] : []),
          ["Tasdiqlash", <StatusBadge key="verification" tone={VERIFICATION[application.verification].tone}>{VERIFICATION[application.verification].text}</StatusBadge>],
          ["Hudud", application.region],
          ["Tajriba", `${application.experience} yil`],
          ["Yuborilgan", <span key="date" className="num">{formatDateTime(application.createdAt)}</span>],
          ["Holat", <StatusBadge key="status" tone={status.tone}>{status.text}</StatusBadge>],
          ...(application.rejectReason ? [["Sabab", application.rejectReason] as [string, string]] : []),
        ]}
      />
    </>
  );
}
