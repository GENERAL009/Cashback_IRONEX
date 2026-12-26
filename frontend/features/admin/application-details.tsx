import { TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { DetailList } from "@/components/ui/card";
import { PhoneLink } from "@/components/ui/phone-link";
import { StatusBadge } from "@/components/ui/status-badge";
import type { ApplicationDetail, RejectReason, Verification } from "@/lib/api/types";
import { APPLICATION_STATUS, REJECT_REASON, VERIFICATION } from "@/lib/domain/labels";
import { formatDateTime } from "@/lib/format";

const NEXT_STEP: Record<Verification, string> = {
  telegram_ok: "Raqam Telegram orqali tasdiqlangan. Qo'ng'iroq shart emas.",
  none: "Qo'ng'iroq qilib ismi, hududi va ishini so'rang.",
  phone_mismatch: "Telegramdagi raqam boshqa. Qo'ng'iroq qilib aniqlang.",
};

const rejection = ({ reject_reason: reason, reject_comment: comment }: Pick<ApplicationDetail, "reject_reason" | "reject_comment">) =>
  [REJECT_REASON[reason as RejectReason], comment].filter(Boolean).join(". ");

/** Shu raqamning oldingi arizalari: operator nega rad etilganini ko'rib tursin */
function Previous({ applications }: { applications: ApplicationDetail["previous"] }) {
  if (applications.length === 0) return null;
  return (
    <section className="mt-4 rounded-md border border-line bg-surface p-3.5">
      <h3 className="mb-2 font-semibold">Oldingi arizalari</h3>
      <ul className="space-y-2 text-small text-muted">
        {applications.map((item) => (
          <li key={item.id}>
            <span className="num">{formatDateTime(item.created_at)}</span>, {APPLICATION_STATUS[item.status].text.toLowerCase()}{item.reject_reason && `: ${rejection(item)}`}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ApplicationDetails({ application }: { application: ApplicationDetail }) {
  const { status, verification, telegram_phone: telegramPhone, assigned_to_name: operator } = application;
  const open = status === "new" || status === "in_review";
  const rows: ([string, ReactNode] | false)[] = [
    ["Telefon", <PhoneLink key="phone" phone={application.phone} />],
    verification === "phone_mismatch" && ["Telegramdagi raqam", <PhoneLink key="telegram" phone={telegramPhone} />],
    ["Tasdiqlash", <StatusBadge key="verification" {...VERIFICATION[verification]} />],
    ["Hudud", [application.region, application.district].filter(Boolean).join(", ")],
    ["Tajriba", `${application.experience_years} yil`],
    ["Yuborilgan", <span key="date" className="num">{formatDateTime(application.created_at)}</span>],
    ["Holat", <StatusBadge key="status" {...APPLICATION_STATUS[status]} />],
    application.contact_attempts > 0 && ["Javob bermadi", <span key="attempts" className="num">{application.contact_attempts} marta</span>],
    operator !== null && [status === "in_review" ? "Ko'rayotgan xodim" : "Ko'rgan xodim", operator],
    status === "rejected" && ["Sabab", rejection(application)],
  ];
  return (
    <>
      {open && (
        <p className="mb-3 flex gap-2.5 rounded-md border border-line bg-surface px-3.5 py-3 text-small text-muted">
          {verification === "phone_mismatch" && <TriangleAlert className="size-4.5 shrink-0 text-gold" aria-hidden />}
          {NEXT_STEP[verification]}
        </p>
      )}
      <DetailList items={rows.filter((row) => row !== false)} />
      <Previous applications={application.previous} />
    </>
  );
}
