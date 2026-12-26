"use client";

import { CircleCheck, CircleX, FileText } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { QueryView } from "@/components/ui/query-view";
import { EmptyState, ListSkeleton } from "@/components/ui/states";
import { Steps } from "@/components/ui/steps";
import { hasStatus } from "@/lib/api/client";
import { $api } from "@/lib/api/query";
import type { RejectReason } from "@/lib/api/types";
import { formatDateTime, formatPhone } from "@/lib/format";
import { forgetApplication, type SavedApplication, useSavedApplication } from "./saved";

const CHECK_EVERY_MS = 30_000;
const STEPS = ["Yuborildi", "Qo'ng'iroq", "Kabinet ochiladi"];

/** Operator tanlagan sabab, usta tushunadigan tilda */
const REJECTED: Record<RejectReason, string> = {
  not_usta: "Dastur faqat ustalar uchun.",
  wrong_data: "Ma'lumotlarda xato bor. Tekshirib, qaytadan yuboring.",
  duplicate: "Bu raqam ro'yxatda bor. Kabinetga shu raqamga keladigan kod bilan kiring.",
  unreachable: "Raqamingizga qo'ng'iroq qilib bo'lmadi. Telefoningiz yoniq bo'lsin va arizani qaytadan yuboring.",
  other: "Sababini bilish uchun IRONEX ofisiga murojaat qiling.",
};

function Panel({ icon, title, text, children }: { icon: ReactNode; title: string; text: ReactNode; children: ReactNode }) {
  return (
    <div className="panel p-5 sm:p-6">
      {icon}
      <h2 className="mt-4 text-h2 font-bold">{title}</h2>
      <p className="mt-2 text-muted">{text}</p>
      <div className="mt-6">{children}</div>
    </div>
  );
}

const NotFound = () => (
  <EmptyState icon={FileText} title="Ariza topilmadi" text="Shu qurilmadan yuborilgan ariza yo'q." action={<ButtonLink href="/ariza">Ariza to'ldirish</ButtonLink>} />
);

function Approved({ firstName }: SavedApplication) {
  return (
    <Panel icon={<CircleCheck className="size-10 text-success" aria-hidden />} title={`Tabriklaymiz, ${firstName}!`} text="Arizangiz tasdiqlandi, kabinetingiz ochildi. Telefon raqamingizga keladigan kod bilan kiring.">
      <ButtonLink href="/kirish" size="lg" block>Kabinetga kirish</ButtonLink>
    </Panel>
  );
}

function Rejected({ reason, onRestart }: { reason: RejectReason; onRestart: () => void }) {
  return (
    <Panel icon={<CircleX className="size-10 text-error" aria-hidden />} title="Arizangiz rad etildi" text={REJECTED[reason]}>
      <div className="space-y-3">
        {reason === "duplicate" && <ButtonLink href="/kirish" size="lg" block>Kabinetga kirish</ButtonLink>}
        <Button size="lg" block variant={reason === "duplicate" ? "secondary" : "primary"} onClick={onRestart}>Qaytadan ariza yuborish</Button>
      </div>
    </Panel>
  );
}

function Waiting({ firstName, phone, sentAt, onRestart }: SavedApplication & { onRestart: () => void }) {
  return (
    <Panel
      icon={<FileText className="size-10 text-gold" aria-hidden />}
      title={`${firstName}, arizangiz qabul qilindi`}
      text={<>Operator uni ko'rib, <span className="num text-ink">{formatPhone(phone)}</span> raqamiga qo'ng'iroq qiladi. Telefoningiz yoniq bo'lsin.</>}
    >
      <Steps steps={STEPS} current={0} />
      <div className="mt-6 space-y-2 border-t border-line pt-5 text-muted">
        <p>Javob shu sahifada chiqadi. Uni yopib, keyinroq ochsangiz ham bo'ladi.</p>
        <p>Tasdiqlangach, kabinetga telefon raqamingizga keladigan kod bilan kirasiz.</p>
        <p className="text-small">Yuborilgan vaqti: <span className="num">{formatDateTime(sentAt)}</span></p>
      </div>
      <Button variant="ghost" className="-ml-4 mt-2" onClick={onRestart}>Raqam xatomi? Qaytadan yuborish</Button>
    </Panel>
  );
}

function Current(application: SavedApplication) {
  const router = useRouter();
  const query = $api.useQuery("get", "/api/v1/public/applications/{status_token}", { params: { path: { status_token: application.statusToken } } }, {
    refetchInterval: ({ state }) => (!state.data || state.data.status === "new" ? CHECK_EVERY_MS : false),
  });
  const restart = () => {
    forgetApplication();
    router.push("/ariza");
  };

  if (hasStatus(query.error, 404)) return <NotFound />;
  return (
    <QueryView query={query} skeleton={<ListSkeleton rows={4} />}>
      {({ status, reject_reason: reason }) => {
        if (status === "approved") return <Approved {...application} />;
        if (status === "rejected") return <Rejected reason={reason as RejectReason} onRestart={restart} />;
        return <Waiting {...application} onRestart={restart} />;
      }}
    </QueryView>
  );
}

/** Ariza yuborilgandan keyingi sahifa: javob shu yerning o'zida chiqadi */
export function ApplicationStatus() {
  const saved = useSavedApplication();
  if (saved === undefined) return <ListSkeleton rows={4} />;
  return saved ? <Current {...saved} /> : <NotFound />;
}
