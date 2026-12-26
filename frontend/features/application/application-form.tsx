"use client";

import { Banknote, CalendarDays, ChevronRight, FileText, Hammer, House, MapPin, Phone, ShieldCheck, UserRound, UsersRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox, Choices, Input, PhoneInput, Select, Textarea } from "@/components/ui/field";
import { FormError } from "@/components/ui/form-message";
import { Honeypot } from "@/components/ui/honeypot";
import { MediaPicker } from "@/components/ui/media-picker";
import { NumberInput } from "@/components/ui/number-input";
import { useToast } from "@/components/ui/toast";
import { api, unwrap } from "@/lib/api/client";
import { uploadApplicationMedia } from "@/lib/api/media";
import { REGION_OPTIONS } from "@/lib/domain/labels";
import { useAttempt } from "@/lib/use-attempt";
import { useForm } from "@/lib/use-form";
import { EMPTY, OTHER_ROOF, ROOF_TYPES, toBody, validate } from "./answers";
import { saveApplication, useSavedApplication } from "./saved";

// Serverdagi chegaralar bilan bir xil
const MAX_FILES = 5;
const MAX_VIDEO_MB = 50;

/** Shu qurilmadan ariza yuborilgan bo'lsa, odam uni qaytadan to'ldirmasin */
function SavedNotice() {
  if (!useSavedApplication()) return null;
  return (
    <Link href="/ariza/holat" className="mb-5 flex min-h-13 items-center gap-3 rounded-md border border-gold/45 bg-gold/8 px-4 py-2.5 hover:border-gold">
      <FileText className="size-5 shrink-0 text-gold" aria-hidden />
      <span className="flex-1">Siz ariza yuborgansiz. <span className="font-semibold text-gold-light">Holatini ko'rish</span></span>
      <ChevronRight className="size-4.5 text-muted" aria-hidden />
    </Link>
  );
}

export function ApplicationForm() {
  const { values, errors, set, handle } = useForm(EMPTY, validate);
  const { attempt, pending, failure } = useAttempt();
  const [uploading, setUploading] = useState(0);
  const router = useRouter();
  const toast = useToast();

  /** Ariza allaqachon qabul qilingan: fayl ketmasa ham usta keyingi qadamga o'tadi */
  async function sendFiles(statusToken: string, files: File[]) {
    let failed = 0;
    for (const [index, file] of files.entries()) {
      setUploading(index + 1);
      await uploadApplicationMedia(statusToken, file).catch(() => failed++);
    }
    if (failed > 0) toast(`Ariza yuborildi, lekin ${failed} ta fayl yuklanmadi. Uni operatorga yuborishingiz mumkin`, "error");
  }

  const submit = handle((answers) => attempt(async () => {
    const { status_token } = await unwrap(api.POST("/api/v1/public/applications", { body: toBody(answers) }));
    saveApplication({ firstName: answers.firstName.trim(), phone: answers.phone, statusToken: status_token, sentAt: new Date().toISOString() });
    await sendFiles(status_token, answers.files);
    router.replace("/ariza/holat");
  }));

  return (
    <>
      <SavedNotice />
      <form onSubmit={submit} noValidate className="space-y-4">
        <Honeypot value={values.website} onChange={(website) => set("website", website)} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Ism" icon={UserRound} autoComplete="given-name" maxLength={100} value={values.firstName} error={errors.firstName} onChange={(event) => set("firstName", event.target.value)} />
          <Input label="Familiya" icon={UserRound} autoComplete="family-name" maxLength={100} value={values.lastName} error={errors.lastName} onChange={(event) => set("lastName", event.target.value)} />
        </div>
        <NumberInput label="Yoshingiz" icon={CalendarDays} maxLength={2} value={values.age} error={errors.age} onChange={(age) => set("age", age)} />
        <PhoneInput label="Telefon raqam" icon={Phone} value={values.phone} error={errors.phone} onChange={(phone) => set("phone", phone)} />
        <Input label="Necha yildan beri tom yopasiz?" icon={Hammer} inputMode="numeric" value={values.experience} error={errors.experience} onChange={(event) => set("experience", event.target.value.replace(/\D/g, "").slice(0, 2))} />
        <Select label="Ish faoliyatingiz qayerda?" icon={MapPin} placeholder="Viloyatni tanlang" options={REGION_OPTIONS} value={values.region} error={errors.region} onChange={(event) => set("region", event.target.value)} />
        <Choices label="Qanday tomlar qilgansiz?" options={ROOF_TYPES} value={values.roofs} error={errors.roofs} onChange={(roofs) => set("roofs", roofs)} />
        {values.roofs.includes(OTHER_ROOF) && (
          <Input label="Boshqa tom turi" icon={House} maxLength={32} value={values.otherRoof} error={errors.otherRoof} onChange={(event) => set("otherRoof", event.target.value)} />
        )}
        <MediaPicker label="Bajargan ishlaringizdan rasm yoki video" hint={`Ixtiyoriy. ${MAX_FILES} tagacha fayl, video ${MAX_VIDEO_MB} MB gacha`} files={values.files} onChange={(files) => set("files", files)} max={MAX_FILES} maxVideoMb={MAX_VIDEO_MB} disabled={pending} />
        <NumberInput label="Brigadangizda necha kishi bor?" icon={UsersRound} maxLength={3} value={values.teamSize} error={errors.teamSize} onChange={(teamSize) => set("teamSize", teamSize)} />
        <NumberInput label="Bir oyda nechta obyekt ola olasiz?" icon={House} maxLength={3} value={values.monthlyObjects} error={errors.monthlyObjects} onChange={(monthlyObjects) => set("monthlyObjects", monthlyObjects)} />
        <Textarea label="Qaysi tuman va viloyatlarda ishlay olasiz?" rows={2} maxLength={255} value={values.workAreas} error={errors.workAreas} onChange={(event) => set("workAreas", event.target.value)} />
        <NumberInput label="1 m² ish haqingiz qancha? (so'm)" icon={Banknote} value={values.price} error={errors.price} onChange={(price) => set("price", price)} />
        <Input label="Qilgan ishingizga kafolat berasizmi, qancha muddatga?" icon={ShieldCheck} placeholder="Masalan: ha, 2 yil" maxLength={100} value={values.warranty} error={errors.warranty} onChange={(event) => set("warranty", event.target.value)} />
        <fieldset>
          <legend className="mb-3 text-small font-medium text-muted">Oxirgi 2 ta buyurtmachingizning telefon raqami (ularning roziligi bilan), ixtiyoriy</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <PhoneInput label="1-buyurtmachi" autoComplete="off" value={values.reference1} error={errors.reference1} onChange={(phone) => set("reference1", phone)} />
            <PhoneInput label="2-buyurtmachi" autoComplete="off" value={values.reference2} error={errors.reference2} onChange={(phone) => set("reference2", phone)} />
          </div>
        </fieldset>
        <Checkbox label="Ma'lumotlarimni qayta ishlashga roziman" checked={values.consent} error={errors.consent} onChange={(event) => set("consent", event.target.checked)} />
        {failure && <FormError>{failure.text}</FormError>}
        {pending && uploading > 0 && <p role="status" className="text-center text-small text-muted">Fayllar yuklanmoqda: {uploading} / {values.files.length}. Sahifani yopmang</p>}
        <Button type="submit" size="lg" block loading={pending}>Ariza yuborish</Button>
        <p className="text-small text-muted">Operator arizangizni ko'rib, shu raqamga qo'ng'iroq qiladi. Javob saytning o'zida ham chiqadi.</p>
      </form>
    </>
  );
}
