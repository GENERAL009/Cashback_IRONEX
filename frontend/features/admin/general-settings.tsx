"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { NumberInput } from "@/components/ui/number-input";
import { QueryView } from "@/components/ui/query-view";
import { StatusBadge } from "@/components/ui/status-badge";
import { api } from "@/lib/api/client";
import { $api } from "@/lib/api/query";
import { useSession } from "@/lib/api/session";
import type { SectionSwitch, Settings } from "@/lib/api/types";
import { useAction } from "@/lib/use-action";
import { useForm } from "@/lib/use-form";
import { useSettings } from "./lists";

/** Bo'limlarni yashirish kalitlari bu yerda emas, Ruletka va Promo kodlar sahifalarida (FeatureSwitch). Bosqich davri Bosqichlar bo'limida. */
type FormSettings = Omit<Settings, SectionSwitch | "level_window_days" | "level_drop_days">;
type NumberKey = { [K in keyof FormSettings]: FormSettings[K] extends number ? K : never }[keyof FormSettings];
type Values = Omit<FormSettings, NumberKey | "leaderboard_prizes"> & Record<NumberKey, number | null> & { prizes: (number | null)[] };
type Rule = { key: NumberKey; label: string; hint?: string; min: number; max: number };

/** Chegaralar serverdagi bilan bir xil: backend/modules/backoffice/api.py */
const APPLICATIONS: Rule[] = [
  { key: "application_claim_minutes", label: "Ariza bitta operatorda turadi, daqiqa", min: 5, max: 1440 },
  { key: "new_usta_days", label: "Usta yangi hisoblanadigan muddat, kun", hint: "Yangi ustalarga mo'ljallangan promokodlar uchun", min: 1, max: 365 },
];
const SMS_LIMIT: Rule = { key: "sms_daily_limit", label: "Bir kunda ko'pi bilan, ta SMS", min: 1, max: 10_000 };
const SMS_TEXT = /^[\x20-\x7E]{1,100}$/;
const REMINDER: Rule = { key: "gift_pickup_reminder_days", label: "Sovg'ani olib ketishni eslatish, kun", min: 1, max: 365 };
const RULES = [...APPLICATIONS, SMS_LIMIT, REMINDER];
const PLACES = ["1-o'rin", "2-o'rin", "3-o'rin"];

function validate(values: Values) {
  const errors: Partial<Record<keyof Values, string>> = {};
  for (const { key, min, max } of RULES) {
    const value = values[key];
    if (value === null || value < min || value > max) errors[key] = `${min} dan ${max} gacha`;
  }
  if (!values.sms_text.includes("{code}")) errors.sms_text = "Matnda {code} bo'lsin, uning o'rniga kod yoziladi";
  else if (!SMS_TEXT.test(values.sms_text)) errors.sms_text = "Faqat lotin harflari, 100 belgigacha";
  // Mukofotlar 1-o'rindan boshlab ketma-ket beriladi
  if (values.prizes.some((prize, index) => prize && index > 0 && !values.prizes[index - 1])) errors.prizes = "Avval oldingi o'rin mukofotini kiriting";
  return errors;
}

const toValues = ({ leaderboard_prizes: prizes, roulette_enabled, promocodes_enabled, level_window_days, level_drop_days, ...rest }: Settings): Values =>
  ({ ...rest, prizes: PLACES.map((_, index) => prizes[index] ?? null) });

/** SMS ni SIM kartali telefon yuboradi. U uzilsa, ustalar kodni Telegram botdan oladi. */
function SmsGateway() {
  const { data } = $api.useQuery("get", "/api/v1/health", undefined, { refetchInterval: 30_000 });
  if (!data) return null;
  return <StatusBadge {...(data.gateway_online ? { tone: "success", text: "SMS telefon ulangan" } : { tone: "error", text: "SMS telefon ulanmagan" })} />;
}

function SettingsForm({ settings }: { settings: Settings }) {
  const { isAdmin } = useSession();
  const { values, errors, set, handle } = useForm(toValues(settings), validate);
  const { run, pending } = useAction();

  const submit = handle(async ({ prizes, ...body }) => {
    // Tekshiruvdan o'tgan: sonlar ichida bo'sh qiymat yo'q
    await run(() => api.PATCH("/api/v1/staff/settings", { body: { ...(body as Omit<FormSettings, "leaderboard_prizes">), leaderboard_prizes: prizes.filter((prize) => prize !== null && prize > 0) as number[] } }), "Sozlamalar saqlandi");
  });
  const numberField = ({ key, label, hint }: Rule) => (
    <NumberInput key={key} label={label} hint={hint} value={values[key]} error={errors[key]} onChange={(value) => set(key, value)} />
  );

  return (
    <form onSubmit={submit} noValidate>
      <fieldset disabled={!isAdmin} className="grid items-start gap-4 lg:grid-cols-2 lg:gap-6">
        <Card title="Reyting mukofotlari" bodyClassName="space-y-4">
          <p className="text-muted">Oy yopilgach, admin tasdig'i bilan birinchi uchlikka coin beriladi. Bo'sh qoldirilsa, mukofot yo'q.</p>
          {PLACES.map((place, index) => (
            <NumberInput key={place} label={`${place}, coin`} value={values.prizes[index]} error={index === 0 ? errors.prizes : undefined} onChange={(prize) => set("prizes", values.prizes.with(index, prize))} />
          ))}
        </Card>
        <Card title="Sovg'ani olib ketish" bodyClassName="space-y-4">
          <Input label="Manzil" maxLength={200} value={values.pickup_address} onChange={(event) => set("pickup_address", event.target.value)} />
          <Input label="Ish vaqti" maxLength={100} value={values.pickup_hours} onChange={(event) => set("pickup_hours", event.target.value)} />
          {numberField(REMINDER)}
        </Card>
        <Card title="Arizalar" bodyClassName="space-y-4">{APPLICATIONS.map(numberField)}</Card>
        <Card title="Kirish kodi SMS da" bodyClassName="space-y-4">
          <SmsGateway />
          <Input label="SMS matni" maxLength={100} hint="{code} o'rniga kod yoziladi" value={values.sms_text} error={errors.sms_text} onChange={(event) => set("sms_text", event.target.value)} />
          {numberField(SMS_LIMIT)}
        </Card>
      </fieldset>
      {isAdmin && <div className="mt-4 flex justify-end lg:mt-6"><Button type="submit" loading={pending}>Saqlash</Button></div>}
    </form>
  );
}

export function GeneralSettings() {
  return <QueryView query={useSettings()}>{(settings) => <SettingsForm settings={settings} />}</QueryView>;
}
