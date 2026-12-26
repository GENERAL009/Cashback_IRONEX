"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { NumberInput, RateInput } from "@/components/ui/number-input";
import { QueryView } from "@/components/ui/query-view";
import { api } from "@/lib/api/client";
import { $api } from "@/lib/api/query";
import { useSession } from "@/lib/api/session";
import type { Settings } from "@/lib/api/types";
import { useAction } from "@/lib/use-action";
import { useForm } from "@/lib/use-form";

type NumberKey = { [K in keyof Settings]: Settings[K] extends number ? K : never }[keyof Settings];
type Values = Omit<Settings, NumberKey | "leaderboard_prizes"> & Record<NumberKey, number | null> & { prizes: (number | null)[] };
type Rule = { key: NumberKey; label: string; hint?: string; min: number; max: number };

/** Chegaralar serverdagi bilan bir xil: backend/modules/backoffice/api.py */
const CASHBACK: Rule[] = [
  { key: "operator_approval_limit", label: "Admin tasdig'i kerak bo'ladigan cashback, coin", min: 0, max: 10 ** 12 },
  { key: "cashback_hold_days", label: "Cashback hamyonga o'tadigan muddat, kun", hint: "Mijoz qaytarib qolishi uchun ehtiyot muddati", min: 0, max: 90 },
  { key: "client_attribution_days", label: "Mijoz ustaga biriktiriladigan muddat, kun", min: 1, max: 3650 },
];
const APPLICATIONS: Rule[] = [
  { key: "telegram_confirm_minutes", label: "Telegram tasdig'ini kutish, daqiqa", min: 5, max: 1440 },
  { key: "application_claim_minutes", label: "Ariza bitta operatorda turadi, daqiqa", min: 5, max: 1440 },
  { key: "new_usta_days", label: "Usta yangi hisoblanadigan muddat, kun", hint: "Yangi ustalarga mo'ljallangan promokodlar uchun", min: 1, max: 365 },
];
const RULES = [...CASHBACK, ...APPLICATIONS, { key: "gift_pickup_reminder_days", label: "Sovg'ani olib ketishni eslatish, kun", min: 1, max: 365 } satisfies Rule];
const MAX_RATE_LIMIT = 5000;
const PLACES = ["1-o'rin", "2-o'rin", "3-o'rin"];

function validate(values: Values) {
  const errors: Partial<Record<keyof Values, string>> = {};
  for (const { key, min, max } of RULES) {
    const value = values[key];
    if (value === null || value < min || value > max) errors[key] = `${min} dan ${max} gacha`;
  }
  if (values.max_rate_bps === null || values.max_rate_bps > MAX_RATE_LIMIT) errors.max_rate_bps = "Ko'pi bilan 50%";
  if (!/^(-?\d+)?$/.test(values.operators_chat_id)) errors.operators_chat_id = "Faqat raqam, masalan -1001234567890";
  // Mukofotlar 1-o'rindan boshlab ketma-ket beriladi
  if (values.prizes.some((prize, index) => prize && index > 0 && !values.prizes[index - 1])) errors.prizes = "Avval oldingi o'rin mukofotini kiriting";
  return errors;
}

function SettingsForm({ settings }: { settings: Settings }) {
  const { isAdmin } = useSession();
  const { leaderboard_prizes: saved, ...rest } = settings;
  const { values, errors, set, handle } = useForm<Values>({ ...rest, prizes: PLACES.map((_, index) => saved[index] ?? null) }, validate);
  const { run, pending } = useAction();

  const submit = handle(async ({ prizes, ...body }) => {
    // Tekshiruvdan o'tgan: sonlar ichida bo'sh qiymat yo'q
    await run(() => api.PATCH("/api/v1/staff/settings", { body: { ...(body as Omit<Settings, "leaderboard_prizes">), leaderboard_prizes: prizes.filter((prize) => prize !== null && prize > 0) as number[] } }), "Sozlamalar saqlandi");
  });
  const numberField = ({ key, label, hint }: Rule) => (
    <NumberInput key={key} label={label} hint={hint} value={values[key]} error={errors[key]} onChange={(value) => set(key, value)} />
  );

  return (
    <form onSubmit={submit} noValidate>
      <fieldset disabled={!isAdmin} className="grid items-start gap-4 lg:grid-cols-2 lg:gap-6">
        <Card title="Cashback" bodyClassName="space-y-4">
          {CASHBACK.map(numberField)}
          <RateInput label="Eng yuqori foiz" hint="Bosqich, shaxsiy foiz va promokod birga shundan oshmaydi" value={values.max_rate_bps} error={errors.max_rate_bps} onChange={(rate) => set("max_rate_bps", rate)} />
        </Card>
        <Card title="Reyting mukofotlari" bodyClassName="space-y-4">
          <p className="text-muted">Oy yopilgach, admin tasdig'i bilan birinchi uchlikka coin beriladi. Bo'sh qoldirilsa, mukofot yo'q.</p>
          {PLACES.map((place, index) => (
            <NumberInput key={place} label={`${place}, coin`} value={values.prizes[index]} error={index === 0 ? errors.prizes : undefined} onChange={(prize) => set("prizes", values.prizes.with(index, prize))} />
          ))}
        </Card>
        <Card title="Sovg'ani olib ketish" bodyClassName="space-y-4">
          <Input label="Manzil" maxLength={200} value={values.pickup_address} onChange={(event) => set("pickup_address", event.target.value)} />
          <Input label="Ish vaqti" maxLength={100} value={values.pickup_hours} onChange={(event) => set("pickup_hours", event.target.value)} />
          {numberField(RULES.at(-1)!)}
        </Card>
        <Card title="Arizalar va xabarlar" bodyClassName="space-y-4">
          {APPLICATIONS.map(numberField)}
          <Input label="Operatorlar Telegram guruhi ID si" inputMode="numeric" className="num" value={values.operators_chat_id} error={errors.operators_chat_id} onChange={(event) => set("operators_chat_id", event.target.value.trim())} />
        </Card>
      </fieldset>
      {isAdmin && <div className="mt-4 flex justify-end lg:mt-6"><Button type="submit" loading={pending}>Saqlash</Button></div>}
    </form>
  );
}

export function GeneralSettings() {
  const query = $api.useQuery("get", "/api/v1/staff/settings");
  return <QueryView query={query}>{(settings) => <SettingsForm settings={settings} />}</QueryView>;
}
