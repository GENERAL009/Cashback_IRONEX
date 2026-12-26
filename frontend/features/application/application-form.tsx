"use client";

import { Banknote, CalendarDays, CircleCheck, Hammer, House, MapPin, Phone, Send, ShieldCheck, UserRound, UsersRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Checkbox, Choices, Input, PhoneInput, Select, Textarea } from "@/components/ui/field";
import { Honeypot } from "@/components/ui/honeypot";
import { MediaPicker } from "@/components/ui/media-picker";
import { NumberInput } from "@/components/ui/number-input";
import { useToast } from "@/components/ui/toast";
import { api, unwrap } from "@/lib/api/client";
import { uploadApplicationMedia } from "@/lib/api/media";
import { REGION_OPTIONS } from "@/lib/domain/labels";
import { useAction } from "@/lib/use-action";
import { isPhone, PHONE_ERROR, useForm } from "@/lib/use-form";
import { savePending } from "./pending";

const OTHER_ROOF = "Boshqa";
const ROOF_TYPES = ["Profnastil", "Metallocherepitsa", "Shifer", OTHER_ROOF];
// Serverdagi chegaralar bilan bir xil
const MAX_FILES = 5;
const MAX_VIDEO_MB = 50;

const EMPTY = {
  firstName: "", lastName: "", age: null as number | null, phone: "",
  experience: "", region: "", roofs: [] as string[], otherRoof: "", files: [] as File[],
  teamSize: null as number | null, monthlyObjects: null as number | null, workAreas: "",
  price: null as number | null, warranty: "", reference1: "", reference2: "",
  consent: false, website: "",
};
type Values = typeof EMPTY;
type Channel = "telegram" | "phone";

const isBetween = (value: number | null, min: number, max: number) => value !== null && value >= min && value <= max;

function validate(values: Values) {
  const errors: Partial<Record<keyof Values, string>> = {};
  if (values.firstName.trim().length < 2) errors.firstName = "Ismingizni kiriting";
  if (values.lastName.trim().length < 2) errors.lastName = "Familiyangizni kiriting";
  if (!isBetween(values.age, 16, 80)) errors.age = "Yoshingizni kiriting, 16 dan 80 gacha";
  if (!isPhone(values.phone)) errors.phone = PHONE_ERROR;
  if (values.experience === "" || Number(values.experience) > 60) errors.experience = "Tajribani yilda kiriting, 0 dan 60 gacha";
  if (!values.region) errors.region = "Viloyatni tanlang";
  if (values.roofs.length === 0) errors.roofs = "Kamida bittasini tanlang";
  if (values.roofs.includes(OTHER_ROOF) && !values.otherRoof.trim()) errors.otherRoof = "Tom turini yozing";
  if (!isBetween(values.teamSize, 1, 500)) errors.teamSize = "Odamlar sonini kiriting, o'zingiz bilan birga";
  if (!isBetween(values.monthlyObjects, 1, 100)) errors.monthlyObjects = "Obyektlar sonini kiriting, 1 dan 100 gacha";
  if (!values.workAreas.trim()) errors.workAreas = "Tuman yoki viloyatlarni yozing";
  if (!isBetween(values.price, 1, 100_000_000)) errors.price = "Narxni so'mda kiriting";
  if (!values.warranty.trim()) errors.warranty = "Kafolat muddatini yoki \"yo'q\" deb yozing";
  if (values.reference1 && !isPhone(values.reference1)) errors.reference1 = PHONE_ERROR;
  if (values.reference2 && !isPhone(values.reference2)) errors.reference2 = PHONE_ERROR;
  if (!values.consent) errors.consent = "Davom etish uchun rozilik kerak";
  return errors;
}

const submit = (values: Values, channel: Channel) =>
  unwrap(api.POST("/api/v1/public/applications", {
    body: {
      first_name: values.firstName.trim(),
      last_name: values.lastName.trim(),
      age: values.age,
      phone: values.phone,
      experience_years: Number(values.experience),
      region: values.region,
      specialties: values.roofs.map((roof) => (roof === OTHER_ROOF ? values.otherRoof.trim() : roof)),
      team_size: values.teamSize,
      monthly_objects: values.monthlyObjects,
      work_areas: values.workAreas.trim(),
      price_per_m2: values.price,
      warranty: values.warranty.trim(),
      reference_phones: [values.reference1, values.reference2].filter(Boolean),
      consent: values.consent,
      channel,
      website: values.website,
    },
  }));

export function ApplicationForm() {
  const { values, errors, set, handle } = useForm(EMPTY, validate);
  const { run, pending } = useAction();
  const [channel, setChannel] = useState<Channel | null>(null);
  const [sent, setSent] = useState(false);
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
    setUploading(0);
    if (failed > 0) toast(`Ariza yuborildi, lekin ${failed} ta fayl yuklanmadi. Uni operatorga yuborishingiz mumkin`, "error");
  }

  const viaTelegram = handle((data) => {
    setChannel("telegram");
    return run(async () => {
      const { status_token, telegram_url } = await submit(data, "telegram");
      savePending({ firstName: data.firstName.trim(), statusToken: status_token, telegramUrl: telegram_url, sentAt: new Date().toISOString() });
      await sendFiles(status_token, data.files);
      router.push("/ariza/telegram");
    });
  });
  const viaPhone = handle(async (data) => {
    setChannel("phone");
    const done = await run(async () => {
      const { status_token } = await submit(data, "phone");
      await sendFiles(status_token, data.files);
    });
    if (done) setSent(true);
  });
  const sending = (button: Channel) => pending && channel === button;

  if (sent) {
    return (
      <div className="panel p-6" role="status">
        <CircleCheck className="size-10 text-success" aria-hidden />
        <h2 className="mt-4 text-h2 font-bold">Arizangiz qabul qilindi</h2>
        <p className="mt-2 text-muted">Operator ish vaqtida sizga qo'ng'iroq qiladi. Telefoningiz yoniq bo'lsin.</p>
        <ButtonLink href="/" variant="secondary" className="mt-6">Bosh sahifaga</ButtonLink>
      </div>
    );
  }

  return (
    <form onSubmit={viaTelegram} noValidate className="space-y-4">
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
      <div className="space-y-3 pt-1">
        {uploading > 0 && <p role="status" className="text-center text-small text-muted">Fayllar yuklanmoqda: {uploading} / {values.files.length}. Sahifani yopmang</p>}
        <Button type="submit" size="lg" block disabled={pending} loading={sending("telegram")}>
          {!sending("telegram") && <Send className="size-4.5" aria-hidden />}Telegram orqali tasdiqlash
        </Button>
        <p className="text-center text-small text-muted">yoki</p>
        <Button size="lg" block variant="secondary" disabled={pending} loading={sending("phone")} onClick={() => viaPhone()}>
          {!sending("phone") && <Phone className="size-4.5" aria-hidden />}Telefon raqamimni qoldirish
        </Button>
        <p className="text-center text-small text-muted">Telefon qoldirsangiz, operator sizga qo'ng'iroq qiladi</p>
      </div>
    </form>
  );
}
