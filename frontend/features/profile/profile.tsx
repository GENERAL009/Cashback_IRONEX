"use client";

import { ChevronRight, CircleCheck, History, LogOut, type LucideIcon, PencilLine, Send, Ticket } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { LevelPlate } from "@/components/brand/level";
import { UstaHeader } from "@/components/layout/usta-header";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, DetailList } from "@/components/ui/card";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Toggle } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { QueryView } from "@/components/ui/query-view";
import { api, unwrap } from "@/lib/api/client";
import { useMe } from "@/lib/api/query";
import { useSignOut } from "@/lib/api/session";
import type { UstaMe } from "@/lib/api/types";
import { formatNumber, formatPhone, formatRate } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { EditProfile } from "./edit-profile";

function MenuLink({ href, icon: Icon, children }: { href: string; icon: LucideIcon; children: string }) {
  return (
    <Link href={href} className="flex min-h-14 items-center gap-3 px-4 font-medium hover:bg-surface sm:px-5">
      <Icon className="size-5 text-gold" aria-hidden /><span className="flex-1">{children}</span><ChevronRight className="size-4.5 text-muted" aria-hidden />
    </Link>
  );
}

function Settings({ me }: { me: UstaMe }) {
  const { run, pending } = useAction();
  const [leaving, setLeaving] = useState(false);
  const signOut = useSignOut();

  const linkTelegram = () => run(async () => {
    const { telegram_url } = await unwrap(api.POST("/api/v1/usta/me/telegram-link"));
    window.location.assign(telegram_url);
  });
  const setMessages = (on: boolean) => run(
    () => api.PATCH("/api/v1/usta/me", { body: { competition_messages: on } }),
    on ? "Reyting xabarlari yoqildi" : "Reyting xabarlari o'chirildi",
  );

  return (
    <Card title="Sozlamalar" className="self-start">
      {me.telegram_linked
        ? <p className="flex min-h-11 items-center gap-2.5"><CircleCheck className="size-5 text-success" aria-hidden />Telegram ulangan, xabarlar botga keladi</p>
        : <Button variant="secondary" disabled={pending} onClick={linkTelegram}><Send className="size-4" aria-hidden />Telegramni ulash</Button>}
      <div className="mt-2"><Toggle label="Reyting xabarlari" checked={me.competition_messages} disabled={pending} onChange={setMessages} /></div>
      <Button variant="danger" className="mt-5" onClick={() => setLeaving(true)}><LogOut className="size-4" aria-hidden />Chiqish</Button>
      <ConfirmationDialog
        open={leaving}
        onClose={() => setLeaving(false)}
        title="Kabinetdan chiqasizmi?"
        description="Keyin shu telefon raqamingiz bilan qayta kirasiz."
        confirmLabel="Chiqish"
        danger
        success="Kabinetdan chiqdingiz"
        onConfirm={signOut}
      />
    </Card>
  );
}

function ProfileView({ me }: { me: UstaMe }) {
  const [editing, setEditing] = useState(false);
  const { level } = me;
  return (
    <div className="grid gap-4 pt-1 lg:grid-cols-2 lg:gap-6">
      <section className="panel flex items-center gap-4 p-4 sm:p-5">
        <Avatar name={me.name} level={level.name} className="size-16 text-h3" />
        <div className="min-w-0 flex-1">
          <h2 className="text-h3 font-bold">{me.name}</h2>
          <p className="num text-muted">{formatPhone(me.phone)}</p>
          <p className="mt-1 text-small"><strong className="num text-gold-light">{formatNumber(me.ball)}</strong> ball</p>
        </div>
        <LevelPlate level={level} className="w-18 shrink-0 sm:w-22" />
      </section>
      <Card className="overflow-hidden" flush>
        <div className="divide-y divide-line">
          <MenuLink href="/kabinet/tarix" icon={History}>Coin tarixi</MenuLink>
          <MenuLink href="/kabinet/promokod" icon={Ticket}>Promokodlar</MenuLink>
        </div>
      </Card>
      <Card title="Shaxsiy ma'lumotlar" action={<Button variant="ghost" size="sm" onClick={() => setEditing(true)}><PencilLine className="size-4" aria-hidden />O'zgartirish</Button>}>
        <DetailList
          items={[
            ["Telefon", <span key="phone" className="num">{formatPhone(me.phone)}</span>],
            ["Viloyat", me.region],
            ...(me.district ? [["Tuman", me.district] as [string, string]] : []),
            ["Tajriba", `${me.experience_years} yil`],
            ["Bosqich", level.name],
            ["Cashback foizi", formatRate(level.rate_bps ?? 0)],
            ["Referal kod", <span key="code" className="num">{me.referral_code}</span>],
          ]}
        />
      </Card>
      <Settings me={me} />
      <Modal open={editing} onClose={() => setEditing(false)} title="Ma'lumotlarni o'zgartirish">
        <EditProfile me={me} onDone={() => setEditing(false)} />
      </Modal>
    </div>
  );
}

export function Profile() {
  const me = useMe();
  return (
    <>
      <UstaHeader title="Profil" />
      <QueryView query={me}>{(data) => <ProfileView me={data} />}</QueryView>
    </>
  );
}
