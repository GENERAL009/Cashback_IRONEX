import { Play, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { DetailList } from "@/components/ui/card";
import { PhoneLink } from "@/components/ui/phone-link";
import { StatusBadge } from "@/components/ui/status-badge";
import type { ApplicationDetail, RejectReason, Verification } from "@/lib/api/types";
import { APPLICATION_STATUS, REJECT_REASON, VERIFICATION } from "@/lib/domain/labels";
import { formatDateTime, formatNumber } from "@/lib/format";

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

function Media({ media }: { media: ApplicationDetail["media"] }) {
  if (media.length === 0) return null;
  return (
    <section className="mt-4">
      <h3 className="mb-2 font-semibold">Bajargan ishlari</h3>
      <ul className="grid grid-cols-3 gap-2">
        {media.map((item, index) => (
          <li key={item.id}>
            <a href={item.url} target="_blank" rel="noreferrer" aria-label={`${index + 1}-${item.kind === "video" ? "video" : "rasm"}ni ochish`} className="relative grid aspect-square place-items-center overflow-hidden rounded-md border border-line bg-surface hover:border-gold">
              {item.kind === "video" ? (
                <Play className="size-8 text-gold" aria-hidden />
              ) : (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={item.url} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
              )}
            </a>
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
    application.age !== null && ["Yoshi", application.age],
    ["Ish faoliyati hududi", [application.region, application.district].filter(Boolean).join(", ")],
    ["Tajriba", `${application.experience_years} yil`],
    application.specialties.length > 0 && ["Qilgan tomlari", application.specialties.join(", ")],
    application.team_size !== null && ["Brigadasi", `${application.team_size} kishi`],
    application.monthly_objects !== null && ["Bir oyda", `${application.monthly_objects} ta obyekt`],
    application.work_areas !== "" && ["Ishlay oladigan joylari", application.work_areas],
    application.price_per_m2 !== null && ["1 m² ish haqi", `${formatNumber(application.price_per_m2)} so'm`],
    application.warranty !== "" && ["Kafolat", application.warranty],
    application.reference_phones.length > 0 && ["Oxirgi buyurtmachilari", (
      <span key="references" className="flex flex-col items-end gap-1">
        {application.reference_phones.map((phone, index) => <PhoneLink key={index} phone={phone} />)}
      </span>
    )],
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
      <Media media={application.media} />
      <Previous applications={application.previous} />
    </>
  );
}
