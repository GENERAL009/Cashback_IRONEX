"use client";

import { RefreshCw } from "lucide-react";
import { Button, IconButton } from "@/components/ui/button";
import { Input, Select, Toggle } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { NumberInput, RateInput } from "@/components/ui/number-input";
import { api } from "@/lib/api/client";
import { $api } from "@/lib/api/query";
import type { Promocode, PromoType } from "@/lib/api/types";
import { optionsOf, PROMO_AUDIENCE, PROMO_TYPE } from "@/lib/domain/labels";
import { formatNumber, formatRate, tashkent } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { useForm } from "@/lib/use-form";

const MIN_CODE = 8;
const MAX_CODE = 32;
/** Adashtiradigan 0/O va 1/I yo'q */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const randomCode = (length = 10) =>
  Array.from(crypto.getRandomValues(new Uint32Array(length)), (value) => ALPHABET[value % ALPHABET.length]).join("");

/** Toshkent vaqtidagi sana: "2027-01-31" */
const dayOf = (iso: string) => tashkent(iso).toISOString().slice(0, 10);

const EMPTY = {
  code: "", type: "coin" as PromoType, value: null as number | null, expires: "",
  maxTotal: null as number | null, maxPerUsta: 1 as number | null, audience: "all" as Promocode["audience"], active: true,
};
type Values = typeof EMPTY;

const toValues = (promo: Promocode): Values => ({
  code: promo.code, type: promo.type, value: promo.value, expires: dayOf(promo.valid_to),
  maxTotal: promo.max_total, maxPerUsta: promo.max_per_usta, audience: promo.audience, active: promo.is_active,
});

function validate(values: Values, maxRateBps: number) {
  const errors: Partial<Record<keyof Values, string>> = {};
  if (values.code.length < MIN_CODE) errors.code = `Kod kamida ${MIN_CODE} belgi bo'lsin`;
  if (!values.value) errors.value = "Qiymatni kiriting";
  else if (values.type === "rate_boost" && values.value > maxRateBps) errors.value = `Ko'pi bilan ${formatRate(maxRateBps)}`;
  if (!values.expires) errors.expires = "Muddatni tanlang";
  else if (values.expires < dayOf(new Date().toISOString())) errors.expires = "Bu sana o'tib ketgan";
  if (!values.maxTotal) errors.maxTotal = "Limitni kiriting";
  if (!values.maxPerUsta) errors.maxPerUsta = "Limitni kiriting";
  return errors;
}

/** Tahrirlashda kodning o'zi va turi o'zgarmaydi: uni ustalarga berib bo'lingan */
export function PromoFormModal({ promo, onClose }: { promo?: Promocode; onClose: () => void }) {
  const { data: settings } = $api.useQuery("get", "/api/v1/staff/settings");
  const { values, errors, set, handle } = useForm(promo ? toValues(promo) : EMPTY, (current) => validate(current, settings?.max_rate_bps ?? 0));
  const { run, pending } = useAction();

  const submit = handle(async ({ code, type, value, expires, maxTotal, maxPerUsta, audience, active }) => {
    const body = {
      value: value!, max_total: maxTotal!, max_per_usta: maxPerUsta!, audience, is_active: active,
      // Tanlangan kun Toshkent vaqti bilan oxirigacha amal qiladi
      valid_to: new Date(`${expires}T23:59:59+05:00`).toISOString(),
    };
    const saved = await run(
      () => promo
        ? api.PATCH("/api/v1/staff/promocodes/{promocode_id}", { params: { path: { promocode_id: promo.id } }, body })
        : api.POST("/api/v1/staff/promocodes", { body: { ...body, code, type, valid_from: new Date().toISOString() } }),
      promo ? "Promokod saqlandi" : "Promokod yaratildi",
    );
    if (saved) onClose();
  });
  const valueProps = { value: values.value, error: errors.value, onChange: (value: number | null) => set("value", value) };

  return (
    <Modal open onClose={onClose} title={promo ? promo.code : "Yangi promokod"} footer={<><Button variant="ghost" onClick={onClose}>Bekor qilish</Button><Button loading={pending} disabled={!settings} onClick={() => submit()}>Saqlash</Button></>}>
      <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        {!promo && (
          <div className="flex items-start gap-2 sm:col-span-2">
            <div className="min-w-0 flex-1">
              <Input label="Kod" autoCapitalize="characters" autoComplete="off" maxLength={MAX_CODE} className="num font-semibold uppercase tracking-wider" value={values.code} error={errors.code} onChange={(event) => set("code", event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} />
            </div>
            <IconButton label="Tasodifiy kod yaratish" className="mt-6.5 size-12 border border-line hover:border-gold" onClick={() => set("code", randomCode())}><RefreshCw className="size-5" /></IconButton>
          </div>
        )}
        <Select
          label="Turi"
          options={optionsOf(PROMO_TYPE)}
          value={values.type}
          disabled={promo !== undefined}
          onChange={(event) => {
            set("type", event.target.value as PromoType);
            set("value", null);
          }}
        />
        {values.type === "rate_boost"
          ? <RateInput label="Qo'shimcha foiz" {...valueProps} />
          : <NumberInput label={values.type === "coin" ? "Bonus coin" : "Spin soni"} {...valueProps} />}
        <Input label="Amal qilish muddati" type="date" value={values.expires} error={errors.expires} onChange={(event) => set("expires", event.target.value)} />
        <Select label="Kimlar uchun" options={optionsOf(PROMO_AUDIENCE)} value={values.audience} onChange={(event) => set("audience", event.target.value as Values["audience"])} />
        <NumberInput label="Umumiy limit, marta" value={values.maxTotal} error={errors.maxTotal} hint={promo && `${formatNumber(promo.used_count)} marta ishlatilgan`} onChange={(limit) => set("maxTotal", limit)} />
        <NumberInput label="Bitta usta uchun limit" value={values.maxPerUsta} error={errors.maxPerUsta} onChange={(limit) => set("maxPerUsta", limit)} />
        <div className="sm:col-span-2"><Toggle label="Faol" checked={values.active} onChange={(active) => set("active", active)} /></div>
        <button type="submit" hidden aria-hidden />
      </form>
    </Modal>
  );
}
