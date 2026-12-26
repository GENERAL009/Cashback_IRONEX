"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button, IconButton } from "@/components/ui/button";
import { Input, PhoneInput, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { NumberInput } from "@/components/ui/number-input";
import { api } from "@/lib/api/client";
import { useIdempotent } from "@/lib/api/idempotency";
import type { StaffLead, Unit, Usta } from "@/lib/api/types";
import { optionsOf, UNIT } from "@/lib/domain/labels";
import { formatNumber } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { isPhone, PHONE_ERROR, useForm } from "@/lib/use-form";
import { toOptions, useCategories } from "./lists";
import { UstaPicker } from "./usta-picker";

const UNITS = optionsOf(UNIT);
const NEW_ITEM = { categoryId: "", title: "", quantity: "", unit: "m2" as Unit, amount: null as number | null };
type Item = typeof NEW_ITEM;

const EMPTY = { clientName: "", clientPhone: "", usta: null as Usta | null, documentRef: "", service: null as number | null, items: [NEW_ITEM] };
type Values = typeof EMPTY;

const toQuantity = (text: string) => Number(text.replace(",", "."));

function validate(values: Values, hasClient: boolean) {
  const errors: Partial<Record<keyof Values, string>> = {};
  if (!hasClient && values.clientName.trim().length < 2) errors.clientName = "Mijoz ismini kiriting";
  if (!hasClient && !isPhone(values.clientPhone)) errors.clientPhone = PHONE_ERROR;
  if (!values.documentRef.trim()) errors.documentRef = "Hujjat raqamini kiriting";
  if (values.items.some((item) => !item.categoryId || !toQuantity(item.quantity) || !item.amount)) errors.items = "Kiriting";
  return errors;
}

/** Bitta mahsulot qatori. `error`: yuborib ko'rilgan, bo'sh maydonlar qizaradi */
function ItemFields({ item, error, onChange, onRemove }: { item: Item; error?: string; onChange: (changes: Partial<Item>) => void; onRemove?: () => void }) {
  const categories = useCategories();
  const category = categories.find(({ id }) => id === item.categoryId);
  return (
    <li className="grid gap-3 rounded-md border border-line p-3.5 sm:grid-cols-2">
      <Select label="Mahsulot" placeholder="Tanlang" options={toOptions(categories)} value={item.categoryId} error={item.categoryId ? undefined : error} onChange={(event) => onChange({ categoryId: event.target.value })} />
      <Input label="Nomi (ixtiyoriy)" maxLength={200} placeholder={category?.name} value={item.title} onChange={(event) => onChange({ title: event.target.value })} />
      <div className="grid grid-cols-[1fr_6.5rem] gap-2">
        <Input label="Miqdori" inputMode="decimal" autoComplete="off" className="num" value={item.quantity} error={toQuantity(item.quantity) ? undefined : error} onChange={(event) => onChange({ quantity: event.target.value.replace(/[^\d.,]/g, "").slice(0, 9) })} />
        <Select label="Birligi" options={UNITS} value={item.unit} onChange={(event) => onChange({ unit: event.target.value as Unit })} />
      </div>
      <div className="flex items-start gap-1">
        <div className="min-w-0 flex-1"><NumberInput label="Summa, so'm" value={item.amount} error={item.amount ? undefined : error} onChange={(amount) => onChange({ amount })} /></div>
        {onRemove && <IconButton label="Qatorni o'chirish" className="mt-6.5 size-12 text-muted" onClick={onRemove}><Trash2 className="size-4.5" /></IconButton>}
      </div>
    </li>
  );
}

/** `lead` berilsa, mijoz va uning ustasi shundan olinadi */
export function OrderFormModal({ lead, onClose }: { lead?: StaffLead; onClose: () => void }) {
  const categories = useCategories();
  const { values, errors, set, handle } = useForm(
    { ...EMPTY, items: [{ ...NEW_ITEM, categoryId: lead?.category_id ?? "" }] },
    (current) => validate(current, lead !== undefined),
  );
  const { run, pending } = useAction();
  const send = useIdempotent();
  const total = values.items.reduce((sum, item) => sum + (item.amount ?? 0), values.service ?? 0);

  const changeItem = (index: number, changes: Partial<Item>) =>
    set("items", values.items.map((item, position) => (position === index ? { ...item, ...changes } : item)));

  const submit = handle(async ({ clientName, clientPhone, usta, documentRef, service, items }) => {
    const body = {
      ...(lead ? { lead_id: lead.id } : { client_name: clientName.trim(), client_phone: clientPhone }),
      usta_id: usta?.id,
      document_ref: documentRef.trim(),
      service_amount: service ?? 0,
      items: items.map(({ categoryId, title, quantity, unit, amount }) => ({
        category_id: categoryId,
        title: title.trim() || categories.find(({ id }) => id === categoryId)!.name,
        quantity: toQuantity(quantity),
        unit,
        amount: amount!,
      })),
    };
    if (await run(() => send((header) => api.POST("/api/v1/staff/orders", { params: { header }, body })), "Zakaz yaratildi")) onClose();
  });

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={lead ? `Yangi zakaz: ${lead.client_name}` : "Yangi zakaz"}
      footer={
        <>
          <p className="mr-auto self-center text-muted">Jami <strong className="num text-h3 text-ink">{formatNumber(total)}</strong> so'm</p>
          <Button variant="ghost" onClick={onClose}>Bekor qilish</Button>
          <Button loading={pending} onClick={() => submit()}>Yaratish</Button>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          {!lead && (
            <>
              <Input label="Mijoz ismi" maxLength={200} value={values.clientName} error={errors.clientName} onChange={(event) => set("clientName", event.target.value)} />
              <PhoneInput label="Mijoz telefoni" value={values.clientPhone} error={errors.clientPhone} onChange={(phone) => set("clientPhone", phone)} />
            </>
          )}
          {!lead?.usta_id && (
            <div className="sm:col-span-2">
              <UstaPicker label="Usta (ixtiyoriy)" hint="Mijoz ustaga avval biriktirilgan bo'lsa, o'zi topiladi" value={values.usta} onChange={(usta) => set("usta", usta)} />
            </div>
          )}
          <Input label="Hujjat raqami" maxLength={64} value={values.documentRef} error={errors.documentRef} onChange={(event) => set("documentRef", event.target.value)} />
          <NumberInput label="Yetkazish va o'rnatish, so'm" hint="Bunga cashback yozilmaydi" value={values.service} onChange={(service) => set("service", service)} />
        </div>
        <section>
          <h3 className="mb-2 font-semibold">Mahsulotlar</h3>
          <ul className="space-y-3">
            {values.items.map((item, index) => (
              <ItemFields
                key={index}
                item={item}
                error={errors.items}
                onChange={(changes) => changeItem(index, changes)}
                onRemove={values.items.length > 1 ? () => set("items", values.items.toSpliced(index, 1)) : undefined}
              />
            ))}
          </ul>
          <Button variant="secondary" size="sm" className="mt-3" onClick={() => set("items", [...values.items, NEW_ITEM])}><Plus className="size-4" aria-hidden />Mahsulot qo'shish</Button>
        </section>
        <button type="submit" hidden aria-hidden />
      </form>
    </Modal>
  );
}
