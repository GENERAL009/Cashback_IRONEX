"use client";

import { ChevronRight, History, LogOut, type LucideIcon, PencilLine, Ticket } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LevelPlate } from "@/components/brand/level";
import { UstaHeader } from "@/components/layout/usta-header";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, DetailList } from "@/components/ui/card";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Input, Select, Toggle } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { findMe, setNotify, updateProfile } from "@/lib/demo/actions";
import { useDemo } from "@/lib/demo/store";
import { REGIONS } from "@/lib/domain/labels";
import { findLevel } from "@/lib/domain/rules";
import type { Usta } from "@/lib/domain/types";
import { formatNumber, formatPhone, formatRate } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { useForm } from "@/lib/use-form";

function EditProfile({ me, onDone }: { me: Usta; onDone: () => void }) {
  const { values, errors, set, handle } = useForm(
    { name: me.name, region: me.region, experience: String(me.experience) },
    ({ name, experience }) => ({
      ...(name.trim().split(/\s+/).length < 2 && { name: "Ism va familiyani yozing" }),
      ...((experience === "" || Number(experience) > 60) && { experience: "0 dan 60 gacha" }),
    }),
  );
  const { run, pending } = useAction();
  const submit = handle(async ({ name, region, experience }) => {
    if (await run(() => updateProfile({ name: name.trim(), region, experience: Number(experience) }), "Ma'lumotlar saqlandi")) onDone();
  });
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Input label="Ism va familiya" value={values.name} error={errors.name} onChange={(event) => set("name", event.target.value)} />
      <Select label="Viloyat" options={REGIONS.map((region) => ({ value: region, label: region }))} value={values.region} onChange={(event) => set("region", event.target.value)} />
      <Input label="Tajriba (yil)" inputMode="numeric" value={values.experience} error={errors.experience} onChange={(event) => set("experience", event.target.value.replace(/\D/g, "").slice(0, 2))} />
      <p className="text-small text-muted">Telefon raqamni faqat operator o'zgartiradi.</p>
      <Button type="submit" size="lg" block loading={pending}>Saqlash</Button>
    </form>
  );
}

function MenuLink({ href, icon: Icon, children }: { href: string; icon: LucideIcon; children: string }) {
  return (
    <Link href={href} className="flex min-h-14 items-center gap-3 px-4 font-medium hover:bg-surface sm:px-5">
      <Icon className="size-5 text-gold" aria-hidden /><span className="flex-1">{children}</span><ChevronRight className="size-4.5 text-muted" aria-hidden />
    </Link>
  );
}

export function Profile() {
  const me = useDemo(findMe);
  const levels = useDemo((state) => state.levels);
  const notify = useDemo((state) => state.notify);
  const level = findLevel(levels, me.level);
  const [editing, setEditing] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const router = useRouter();

  return (
    <>
      <UstaHeader title="Profil" />
      <div className="grid gap-4 pt-1 lg:grid-cols-2 lg:gap-6">
        <section className="panel flex items-center gap-4 p-4 sm:p-5">
          <Avatar name={me.name} level={me.level} className="size-16 text-h3" />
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
              ["Telefon", <span key="p" className="num">{formatPhone(me.phone)}</span>],
              ["Viloyat", me.region],
              ["Tajriba", `${me.experience} yil`],
              ["Bosqich", level.name],
              ["Cashback foizi", formatRate(level.rateBps)],
              ["Referal kod", "JASUR-4821"],
            ]}
          />
        </Card>
        <Card title="Sozlamalar" className="self-start">
          <div className="flex flex-col items-start gap-1">
            <Toggle label="Cashback xabarlari" checked={notify.cashback} onChange={(cashback) => setNotify({ cashback })} />
            <Toggle label="Reyting xabarlari" checked={notify.ranking} onChange={(ranking) => setNotify({ ranking })} />
          </div>
          <Button variant="danger" className="mt-5" onClick={() => setLeaving(true)}><LogOut className="size-4" aria-hidden />Chiqish</Button>
        </Card>
      </div>
      <Modal open={editing} onClose={() => setEditing(false)} title="Ma'lumotlarni o'zgartirish">
        <EditProfile me={me} onDone={() => setEditing(false)} />
      </Modal>
      <ConfirmationDialog
        open={leaving}
        onClose={() => setLeaving(false)}
        title="Kabinetdan chiqasizmi?"
        description="Qayta kirish uchun telefoningizga kod yuboriladi."
        confirmLabel="Chiqish"
        danger
        success="Kabinetdan chiqdingiz"
        onConfirm={async () => router.push("/")}
      />
    </>
  );
}
