"use client";

import { Button } from "@/components/ui/button";
import { Input, Textarea, Toggle } from "@/components/ui/field";
import { ImageUpload } from "@/components/ui/image-upload";
import { Modal } from "@/components/ui/modal";
import { NumberInput } from "@/components/ui/number-input";
import { api } from "@/lib/api/client";
import type { Media, StaffGift } from "@/lib/api/types";
import { useAction } from "@/lib/use-action";
import { useForm } from "@/lib/use-form";

const EMPTY = { name: "", description: "", image: null as Media | null, inShop: true, price: null as number | null, stock: null as number | null, active: true };
type Values = typeof EMPTY;

const toValues = (gift: StaffGift): Values => ({
  name: gift.name,
  description: gift.description,
  image: gift.image_id && gift.image_url ? { id: gift.image_id, url: gift.image_url } : null,
  inShop: gift.coin_price !== null,
  price: gift.coin_price,
  stock: gift.stock,
  active: gift.is_active,
});

/** `reserved`: ustalarga band qilingan dona, ombor undan kam bo'lolmaydi */
function validate(values: Values, reserved: number) {
  const errors: Partial<Record<keyof Values, string>> = {};
  if (values.name.trim().length < 2) errors.name = "Sovg'a nomini kiriting";
  if (!values.image) errors.image = "Rasm tanlang";
  if (values.inShop && !values.price) errors.price = "Narxni kiriting";
  if (values.stock === null) errors.stock = "Sonini kiriting";
  else if (values.stock < reserved) errors.stock = `${reserved} dona ustalarga band qilingan`;
  return errors;
}

/** `gift` berilmasa, yangi sovg'a yaratiladi */
export function GiftFormModal({ gift, onClose }: { gift?: StaffGift; onClose: () => void }) {
  const { values, errors, set, handle } = useForm(gift ? toValues(gift) : EMPTY, (current) => validate(current, gift?.reserved ?? 0));
  const { run, pending } = useAction();

  const submit = handle(async ({ name, description, image, inShop, price, stock, active }) => {
    const body = { name: name.trim(), description: description.trim(), image_id: image!.id, coin_price: inShop ? price : null, stock: stock!, is_active: active };
    const saved = await run(
      () => gift
        ? api.PATCH("/api/v1/staff/gifts/{gift_id}", { params: { path: { gift_id: gift.id } }, body })
        : api.POST("/api/v1/staff/gifts", { body }),
      gift ? "Sovg'a saqlandi" : "Sovg'a qo'shildi",
    );
    if (saved) onClose();
  });

  return (
    <Modal open onClose={onClose} title={gift ? "Sovg'ani tahrirlash" : "Yangi sovg'a"} size="lg" footer={<><Button variant="ghost" onClick={onClose}>Bekor qilish</Button><Button loading={pending} onClick={() => submit()}>Saqlash</Button></>}>
      <form onSubmit={submit} noValidate className="grid gap-5 sm:grid-cols-[15rem_1fr]">
        <ImageUpload label="Rasm" src={values.image?.url ?? null} error={errors.image} onChange={(image) => set("image", image)} />
        <div className="space-y-4">
          <Input label="Nomi" value={values.name} error={errors.name} maxLength={200} onChange={(event) => set("name", event.target.value)} />
          <Textarea label="Tavsif (ixtiyoriy)" rows={2} value={values.description} maxLength={2000} onChange={(event) => set("description", event.target.value)} />
          <Toggle label="Coin do'konida sotiladi" checked={values.inShop} onChange={(inShop) => set("inShop", inShop)} />
          <div className="grid gap-4 min-[420px]:grid-cols-2">
            {values.inShop && <NumberInput label="Narxi, coin" value={values.price} error={errors.price} onChange={(price) => set("price", price)} />}
            <NumberInput label="Ombordagi soni" value={values.stock} error={errors.stock} onChange={(stock) => set("stock", stock)} />
          </div>
          <Toggle label="Faol: ustalarga ko'rinadi" checked={values.active} onChange={(active) => set("active", active)} />
        </div>
        <button type="submit" hidden aria-hidden />
      </form>
    </Modal>
  );
}
