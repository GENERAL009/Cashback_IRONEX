"use client";

import { PhoneCall, Play } from "lucide-react";
import type { ReactNode } from "react";
import { DetailList } from "@/components/ui/card";
import { PhoneLink } from "@/components/ui/phone-link";
import { StatusBadge } from "@/components/ui/status-badge";
import { $api } from "@/lib/api/query";
import type { ApplicationDetail, RejectReason } from "@/lib/api/types";
import { APPLICATION_STATUS, phoneCheckOf, REJECT_REASON } from "@/lib/domain/labels";
import { isOpenApplication } from "@/lib/domain/rules";
import { formatDateTime, formatNumber } from "@/lib/format";

const rejection = ({ reject_reason: reason, reject_comment: comment }: Pick<ApplicationDetail, "reject_reason" | "reject_comment">) =>
  [REJECT_REASON[reason as RejectReason], comment].filter(Boolean).join(". ");

/** Raqam egasini kod bilan tekshirib bo'lmaydi, shuning uchun operator qo'ng'iroq qiladi */
function NextStep({ application }: { application: ApplicationDetail }) {
  const { existing_usta_id: ustaId } = application;
  const { data: usta } = $api.useQuery("get", "/api/v1/staff/ustas/{usta_id}", { params: { path: { usta_id: ustaId ?? "" } } }, { enabled: ustaId !== null });
  if (!isOpenApplication(application) || (ustaId === null && application.phone_confirmed)) return null;
  return (
    <p className="mb-3 flex gap-2.5 rounded-md border border-gold/45 bg-gold/8 px-3.5 py-3 text-small">
      <PhoneCall className="size-4.5 shrink-0 text-gold" aria-hidden />
      {ustaId === null
        ? "Raqam tasdiqlanmagan. Qo'ng'iroq qilib, javoblarini tekshiring va qaysi viloyatda ishlashini so'rang."
        : <span>Bu raqam ro'yxatda bor{usta && <>: <strong>{usta.first_name} {usta.last_name}</strong></>}. Kabinetga shu raqamga keladigan kod bilan kirishini ayting va arizani rad eting.</span>}
    </p>
  );
}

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
    <ul className="mt-2 grid grid-cols-3 gap-2">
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
  );
}

/** Anketadagi bitta savol va ustaning javobi */
function Question({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-3 py-3.5">
      <span className="num grid size-6 shrink-0 place-items-center rounded-full bg-gold text-small font-bold text-on-gold" aria-hidden>{number}</span>
      <div className="min-w-0 flex-1">
        <h3 className="text-small text-muted">{title}</h3>
        <div className="mt-1 font-medium">{children}</div>
      </div>
    </li>
  );
}

/** Savol keyin qo'shilgan bo'lsa, eski arizada javobi yo'q */
const NoAnswer = () => <span className="font-normal text-muted">Javob yo'q</span>;

/** Javoblar "Usta arizasi" formasidagi 5 ta savol tartibida */
function Answers({ application }: { application: ApplicationDetail }) {
  const { age, specialties, media, team_size: team, monthly_objects: objects, warranty, reference_phones: phones } = application;
  return (
    <ol className="divide-y divide-line border-y border-line">
      <Question number={1} title="Ismi, yoshi va telefon raqami">
        <p className="text-h3 font-bold">{application.first_name} {application.last_name}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-3">
          {age !== null && <span className="num">{age} yosh</span>}
          <PhoneLink phone={application.phone} />
        </p>
      </Question>
      <Question number={2} title="Necha yildan beri tom yopadi?"><span className="num">{application.experience_years} yil</span></Question>
      <Question number={3} title="Qanday tomlar qilgan? Ishlaridan rasm yoki video">
        {specialties.length > 0 ? specialties.join(", ") : <NoAnswer />}
        {media.length > 0 ? <Media media={media} /> : <p className="mt-1 text-small font-normal text-muted">Rasm yoki video yubormagan</p>}
      </Question>
      <Question number={4} title="Brigadasida necha kishi bor va bir oyda nechta obyekt ola oladi?">
        {team === null && objects === null ? <NoAnswer /> : [team !== null && `${team} kishi`, objects !== null && `oyiga ${objects} ta obyekt`].filter(Boolean).join(", ")}
      </Question>
      <Question number={5} title="Qilgan ishiga kafolat bera oladimi?">
        {warranty || <NoAnswer />}
        {phones.length > 0 && (
          <div className="mt-2">
            <p className="text-small font-normal text-muted">Buyurtmachilari</p>
            {phones.map((phone, index) => <p key={index}><PhoneLink phone={phone} /></p>)}
          </div>
        )}
      </Question>
    </ol>
  );
}

export function ApplicationDetails({ application }: { application: ApplicationDetail }) {
  const { status, contact_attempts: attempts, assigned_to_name: operator } = application;
  const rows: ([string, ReactNode] | false)[] = [
    ["Tasdiqlash", <StatusBadge key="check" {...phoneCheckOf(application)} />],
    ["Yuborilgan", <span key="date" className="num">{formatDateTime(application.created_at)}</span>],
    ["Holat", <StatusBadge key="status" {...APPLICATION_STATUS[status]} />],
    attempts > 0 && ["Javob bermadi", <span key="attempts" className="num">{attempts} marta</span>],
    operator !== null && [status === "in_review" ? "Ko'rayotgan xodim" : "Ko'rgan xodim", operator],
    status === "rejected" && ["Sabab", rejection(application)],
    application.region !== "" && ["Viloyat", [application.region, application.district].filter(Boolean).join(", ")],
    // Oldingi anketada so'ralgan, yangisida yo'q
    application.work_areas !== "" && ["Ishlay oladigan joylari", application.work_areas],
    application.price_per_m2 !== null && ["1 m² ish haqi", `${formatNumber(application.price_per_m2)} so'm`],
  ];
  return (
    <>
      <NextStep application={application} />
      <Answers application={application} />
      <DetailList items={rows.filter((row) => row !== false)} />
      <Previous applications={application.previous} />
    </>
  );
}
