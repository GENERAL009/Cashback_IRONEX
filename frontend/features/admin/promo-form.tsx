"use client";

import { RefreshCw } from "lucide-react";
import { Button, IconButton } from "@/components/ui/button";
import { Input, Select, Toggle } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { NumberInput, RateCell } from "@/components/ui/number-input";
import { savePromocode } from "@/lib/demo/actions";
import { DEMO_NOW } from "@/lib/demo/data";
import { PROMO_TYPE } from "@/lib/domain/labels";
import { MAX_RATE_BPS } from "@/lib/domain/rules";
import type { Promocode, PromoType } from "@/lib/domain/types";
import { formatRate } from "@/lib/format";
import { toOptions } from "@/lib/search";
import { useAction } from "@/lib/use-action";
import { useForm } from "@/lib/use-form";

const MIN_CODE = 8;
/** Adashtiradigan 0/O va 1/I yo'q */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const VALUE_LABEL: Record<PromoType, string> = { coin: "Bonus coin", rate_boost: "Qo'shimcha foiz", spin: "Spin soni" };

function randomCode(length = 10) {
  return Array.from(crypto.getRandomValues(new Uint32Array(length)), (value) => ALPHABET[value % ALPHABET.length]).join("");
}

const EMPTY = { code: "", type: "coin" as PromoType, value: null as number | null, expires: "", maxTotal: null as number | null, active: true };
type Values = typeof EMPTY;

function validate(values: Values) {
  const errors: Partial<Record<keyof Values, string>> = {};
  if (values.code.length < MIN_CODE) errors.code = `Kod kamida ${MIN_CODE} belgi bo'lsin`;
  if (!values.value) errors.value = "Qiymatni kiriting";
  else if (values.type === "rate_boost" && values.value > MAX_RATE_BPS) errors.value = `Ko'pi bilan ${formatRate(MAX_RATE_BPS)}`;
  if (!values.expires) errors.expires = "Muddatni tanlang";
  else if (values.expires < DEMO_NOW.slice(0, 10)) errors.expires = "Bu sana o'tib ketgan";
  if (!values.maxTotal) errors.maxTotal = "Limitni kiriting";
  return errors;
}

/** Tahrirlashda kodning o'zi va turi o'zgarmaydi: uni ustalarga berib bo'lingan */
export function PromoFormModal({ promo, onClose }: { promo?: Promocode; onClose: () => void }) {
  const { values, errors, set, handle } = useForm<Values>(
    promo ? { ...promo, expires: promo.expiresAt.slice(0, 10) } : EMPTY,
    (current) => {
      const { code, ...rest } = validate(current);
      return promo || !code ? rest : { code, ...rest };
    },
  );
  const { run, pending } = useAction();

  const submit = handle(async ({ code, type, value, expires, maxTotal, active }) => {
    // Tanlangan kun Toshkent vaqti bilan oxirigacha amal qiladi
    const expiresAt = new Date(`${expires}T23:59:00+05:00`).toISOString();
    const saved = await run(
      () => savePromocode({ id: promo?.id, code, type, value: value!, expiresAt, maxTotal: maxTotal!, active }),
      promo ? "Promokod saqlandi" : "Promokod yaratildi",
    );
    if (saved) onClose();
  });

  return (
    <Modal open onClose={onClose} title={promo ? promo.code : "Yangi promokod"} footer={<><Button variant="ghost" onClick={onClose}>Bekor qilish</Button><Button loading={pending} onClick={() => submit()}>Saqlash</Button></>}>
      <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        {!promo && (
          <div className="flex items-start gap-2 sm:col-span-2">
            <div className="min-w-0 flex-1">
              <Input label="Kod" autoCapitalize="characters" autoComplete="off" maxLength={20} className="num font-semibold uppercase tracking-wider" value={values.code} error={errors.code} onChange={(event) => set("code", event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} />
            </div>
            <IconButton label="Tasodifiy kod yaratish" className="mt-6.5 size-12 border border-line hover:border-gold" onClick={() => set("code", randomCode())}><RefreshCw className="size-5" /></IconButton>
          </div>
        )}
        <Select
          label="Turi"
          options={toOptions(PROMO_TYPE)}
          value={values.type}
          disabled={promo !== undefined}
          onChange={(event) => {
            set("type", event.target.value as PromoType);
            set("value", null);
          }}
        />
        {values.type === "rate_boost" ? (
          <div>
            <p className="mb-1.5 text-small font-medium text-muted" aria-hidden>{VALUE_LABEL.rate_boost}</p>
            <RateCell label={VALUE_LABEL.rate_boost} value={values.value} invalid={errors.value !== undefined} onChange={(value) => set("value", value)} className="min-h-12" />
            {errors.value && <p className="mt-1.5 text-small text-error">{errors.value}</p>}
          </div>
        ) : <NumberInput label={VALUE_LABEL[values.type]} value={values.value} error={errors.value} onChange={(value) => set("value", value)} />}
        <Input label="Amal qilish muddati" type="date" value={values.expires} error={errors.expires} onChange={(event) => set("expires", event.target.value)} />
        <NumberInput label="Umumiy limit, marta" value={values.maxTotal} error={errors.maxTotal} hint={promo ? `${promo.used} marta ishlatilgan` : undefined} onChange={(maxTotal) => set("maxTotal", maxTotal)} />
        <div className="sm:col-span-2"><Toggle label="Faol" checked={values.active} onChange={(active) => set("active", active)} /></div>
        <button type="submit" hidden aria-hidden />
      </form>
    </Modal>
  );
}
