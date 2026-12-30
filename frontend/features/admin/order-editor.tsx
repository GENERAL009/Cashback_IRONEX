"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, PhoneInput } from "@/components/ui/field";
import { NumberCell, NumberInput } from "@/components/ui/number-input";
import { PageHeader } from "@/components/ui/page-header";
import { PhoneLink } from "@/components/ui/phone-link";
import { QueryView } from "@/components/ui/query-view";
import { StatusBadge } from "@/components/ui/status-badge";
import { STAFF_ESTIMATE_OPEN } from "@/features/configurator/availability";
import { readDesign } from "@/features/configurator/design";
import { EditorLayout } from "@/features/configurator/editor";
import { type EstimateRow, PART_KEYS, type PartKey, type Settings } from "@/features/configurator/project";
import { describeHouse } from "@/features/configurator/summary";
import { useEditor } from "@/features/configurator/use-editor";
import { api } from "@/lib/api/client";
import { useIdempotent } from "@/lib/api/idempotency";
import { $api } from "@/lib/api/query";
import type { Lead, Unit } from "@/lib/api/types";
import { LEAD_STATUS } from "@/lib/domain/labels";
import { formatDateTime, formatDecimal, formatNumber } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { isPhone, PHONE_ERROR, useForm } from "@/lib/use-form";
import { LeadActions } from "./lead-actions";
import { linesOf } from "./lead-note";
import { useCategories } from "./lists";
import { OrderFormModal } from "./order-form";
import { coinsOf, type OrderUsta, OrderUstaField } from "./order-usta";
import { savedPrices, savePrices } from "./saved-prices";

const UNITS: Record<EstimateRow["unit"], Unit> = { "p. m": "metr", dona: "dona" };
const isPart = (key: string): key is PartKey => (PART_KEYS as string[]).includes(key);

type Row = {
  key: string;
  title: string;
  /** Narx shu nom bilan eslab qolinadi: gofra yoki detal uzunligi almashsa, narxi ham boshqa */
  priceKey: string;
  category: "profnastil" | "gibka";
  quantity: number;
  unit: EstimateRow["unit"];
};

function rowsOf(rows: EstimateRow[], { materials, trims }: Settings): Row[] {
  return rows.map(({ key, name, quantity, unit }) => {
    const part = isPart(key) ? materials[key] : null;
    const trim = trims.find(({ id }) => id === key);
    return {
      key, unit,
      title: part ? `${name}, ${part.ral}` : name,
      priceKey: part ? part.profile : trim ? `${key}:${trim.length}` : key,
      category: part || key === "screw" ? "profnastil" : "gibka",
      // Backend uch xonagacha saqlaydi
      quantity: Math.round(quantity * 1000) / 1000,
    };
  });
}

/** Operatorning 3D tahrirlagichi: mijozning so'rovi bo'yicha yoki noldan. Narxlar va zakaz `STAFF_ESTIMATE_OPEN` bilan ochiladi. */
export function OrderEditor({ leadId }: { leadId?: string }) {
  return leadId ? <LeadEditor leadId={leadId} /> : <Workspace />;
}

function LeadEditor({ leadId }: { leadId: string }) {
  const query = $api.useQuery("get", "/api/v1/staff/leads/{lead_id}", { params: { path: { lead_id: leadId } } });
  return <QueryView query={query}>{(lead) => <Workspace lead={lead} />}</QueryView>;
}

function Workspace({ lead }: { lead?: Lead }) {
  const router = useRouter();
  const categories = useCategories();
  // So'rov yangilanib tursa ham operator o'zgartirgan uy joyida qoladi
  const [design] = useState(() => (lead ? readDesign(lead.context) : null));
  const editor = useEditor(design);
  const { plan, model, settings, estimate } = editor.project;
  const rows = rowsOf(estimate.rows, settings);
  const [ordering, setOrdering] = useState(false);
  const { run, pending } = useAction();
  const send = useIdempotent();

  const { values, errors, set, handle } = useForm(
    { clientName: "", clientPhone: "", usta: null as OrderUsta | null, documentRef: "", service: null as number | null, prices: savedPrices(), skipped: [] as string[] },
    ({ clientName, clientPhone, documentRef, prices, skipped }) => {
      const taken = rows.filter(({ key }) => !skipped.includes(key));
      return {
        ...(!lead && clientName.trim().length < 2 && { clientName: "Mijoz ismini kiriting" }),
        ...(!lead && !isPhone(clientPhone) && { clientPhone: PHONE_ERROR }),
        ...(!documentRef.trim() && { documentRef: "Hujjat raqamini kiriting" }),
        ...(taken.length === 0 && { skipped: "Kamida bitta mahsulotni belgilang" }),
        ...(taken.some(({ priceKey }) => !prices[priceKey]) && { prices: "Belgilangan har mahsulot narxini kiriting" }),
      };
    },
  );
  const lines = rows.map((row) => {
    const price = values.prices[row.priceKey] ?? null;
    return { ...row, price, taken: !values.skipped.includes(row.key), sum: Math.round(row.quantity * (price ?? 0)) };
  });
  const taken = lines.filter((line) => line.taken);
  const total = taken.reduce((sum, line) => sum + line.sum, values.service ?? 0);

  const categoryOf = (code: string) => (categories.find((category) => category.code === code) ?? categories[0])?.id ?? "";
  const coins = coinsOf(taken.map(({ category, sum }) => ({ categoryId: categoryOf(category), amount: sum })), categories);

  const submit = handle(async ({ clientName, clientPhone, usta, documentRef, service }) => {
    const body = {
      ...(lead ? { lead_id: lead.id } : { client_name: clientName.trim(), client_phone: clientPhone }),
      usta_id: usta?.id,
      document_ref: documentRef.trim(),
      service_amount: service ?? 0,
      note: describeHouse(plan, model, settings),
      items: taken.map(({ category, title, quantity, unit, sum }) => ({ category_id: categoryOf(category), title, quantity, unit: UNITS[unit], amount: sum })),
    };
    if (await run(() => send((header) => api.POST("/api/v1/staff/orders", { params: { header }, body })), "Zakaz yaratildi")) {
      savePrices(Object.fromEntries(taken.map(({ priceKey, price }) => [priceKey, price])));
      router.push("/admin/zakazlar");
    }
  });

  const result = (
    <>
      <p aria-live="polite" className="min-w-0">
        <span className="block text-small text-muted">Jami</span>
        <strong className="figure text-h2 text-gold-light">{formatNumber(total)}</strong> so'm
      </p>
      <Button size="lg" className="shrink-0" loading={pending} disabled={categories.length === 0} onClick={() => submit()}>Zakaz yaratish</Button>
    </>
  );

  return (
    <div className={STAFF_ESTIMATE_OPEN ? "pb-24 lg:pb-0" : undefined}>
      <Link href={lead ? "/admin/sorovlar" : "/admin/zakazlar"} className="mb-3 inline-flex min-h-11 items-center gap-2 text-muted hover:text-ink">
        <ArrowLeft className="size-4.5" aria-hidden />{lead ? "So'rovlar" : "Zakazlar"}
      </Link>
      <PageHeader
        title={lead ? lead.client_name : "3D tahrirlagich"}
        subtitle={lead ? "Mijoz yuborgan uy. O'zgartirish mumkin." : "Uyni chizing va detallarni tanlang"}
        actions={<>{lead && <LeadActions lead={lead} />}{!STAFF_ESTIMATE_OPEN && <Button onClick={() => setOrdering(true)}>Oddiy zakaz</Button>}</>}
      />
      {lead && <LeadCard lead={lead} isText={!design} />}

      <EditorLayout
        editor={editor}
        label="Zakaz summasi"
        panel={STAFF_ESTIMATE_OPEN && result}
        products={STAFF_ESTIMATE_OPEN && (
          <Card title="Mahsulotlar va narxlar" flush>
            <div className={`${GRID} hidden h-11 border-b border-line text-small text-muted sm:grid`} aria-hidden>
              <span>Nomi</span><span className="text-right">Soni</span><span className="text-right">Narxi, so'm</span><span className="text-right">Summa, so'm</span>
            </div>
            <ul>
              {lines.map((line) => (
                <PriceRow
                  key={line.key}
                  line={line}
                  invalid={errors.prices !== undefined && line.taken && !line.price}
                  onPrice={(price) => set("prices", { ...values.prices, [line.priceKey]: price })}
                  onTake={(take) => set("skipped", take ? values.skipped.filter((key) => key !== line.key) : [...values.skipped, line.key])}
                />
              ))}
            </ul>
            <form onSubmit={submit} noValidate className="space-y-4 p-4 sm:p-5">
              {(errors.skipped ?? errors.prices) && <p role="alert" className="text-small text-error">{errors.skipped ?? errors.prices}</p>}
              <div className="grid gap-4 sm:grid-cols-2">
                {!lead && (
                  <>
                    <Input label="Mijoz ismi" maxLength={200} value={values.clientName} error={errors.clientName} onChange={(event) => set("clientName", event.target.value)} />
                    <PhoneInput label="Mijoz telefoni" value={values.clientPhone} error={errors.clientPhone} onChange={(phone) => set("clientPhone", phone)} />
                  </>
                )}
                <Input label="Hujjat raqami" maxLength={64} value={values.documentRef} error={errors.documentRef} onChange={(event) => set("documentRef", event.target.value)} />
                <NumberInput label="Yetkazish va o'rnatish, so'm" value={values.service} onChange={(service) => set("service", service)} />
              </div>
              <OrderUstaField usta={values.usta} coins={coins} onChange={(usta) => set("usta", usta)} />
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4">{result}</div>
            </form>
          </Card>
        )}
      />
      {STAFF_ESTIMATE_OPEN && editor.ready && <div className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-3 border-t border-line bg-card px-4 py-3 lg:hidden">{result}</div>}
      {ordering && <OrderFormModal lead={lead} onClose={() => setOrdering(false)} />}
    </div>
  );
}

/** `isText`: so'rovdan uyni tiklab bo'lmadi, operator uni matnga qarab chizadi */
function LeadCard({ lead, isText }: { lead: Lead; isText: boolean }) {
  return (
    <section className="panel mb-5 space-y-3 px-4 py-3 sm:px-5">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <StatusBadge {...LEAD_STATUS[lead.status]} />
        <PhoneLink phone={lead.client_phone} />
        <span className="text-muted">Yuborilgan: <span className="num">{formatDateTime(lead.created_at)}</span></span>
        {lead.order && <span className="text-gold-light">Bu so'rov bo'yicha zakaz bor: <span className="num">{lead.order.number}</span></span>}
      </div>
      {isText && (
        <div className="border-t border-line pt-3">
          <p className="font-semibold">Bu so'rovda faqat matn bor. Uyni shunga qarab chizing:</p>
          <ul className="mt-1 text-muted">{linesOf(lead).map((line) => <li key={line}>{line}</li>)}</ul>
        </div>
      )}
    </section>
  );
}

const GRID = "grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 px-4 sm:grid-cols-[minmax(0,1fr)_6.5rem_7.5rem_7rem] sm:px-5";

type Line = Row & { price: number | null; taken: boolean; sum: number };

/** Belgisi olingan mahsulot zakazga kirmaydi */
function PriceRow({ line: { title, quantity, unit, price, taken, sum }, invalid, onPrice, onTake }: {
  line: Line; invalid: boolean; onPrice: (price: number | null) => void; onTake: (take: boolean) => void;
}) {
  const amount = `${formatDecimal(quantity)} ${unit}`;
  return (
    <li className={`${GRID} border-b border-line/70 py-2`}>
      <label className="col-span-2 flex min-h-11 cursor-pointer items-center gap-3 font-medium sm:col-span-1">
        <input type="checkbox" className="size-5 shrink-0 accent-gold" checked={taken} onChange={(event) => onTake(event.target.checked)} />
        <span className={taken ? undefined : "text-muted line-through"}>{title}</span>
      </label>
      <span className="num hidden text-right sm:block">{amount}</span>
      <span className="flex items-center gap-2">
        <span className="num whitespace-nowrap text-muted sm:hidden">{amount} ×</span>
        <span className="w-28 sm:w-full"><NumberCell label={`${title}: narxi, so'm`} value={price} disabled={!taken} invalid={invalid} onChange={onPrice} /></span>
      </span>
      <span className="num text-right font-semibold">{taken ? formatNumber(sum) : "0"}</span>
    </li>
  );
}
