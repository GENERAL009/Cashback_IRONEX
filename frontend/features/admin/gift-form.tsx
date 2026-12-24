"use client";

import { Button } from "@/components/ui/button";
import { Input, Toggle } from "@/components/ui/field";
import { ImageUpload } from "@/components/ui/image-upload";
import { Modal } from "@/components/ui/modal";
import { NumberInput } from "@/components/ui/number-input";
import { saveGift } from "@/lib/demo/actions";
import type { Gift } from "@/lib/domain/types";
import { useAction } from "@/lib/use-action";
import { useForm } from "@/lib/use-form";

const EMPTY = { name: "", image: "", inShop: true, coinPrice: null as number | null, stock: null as number | null, active: true };
type Values = typeof EMPTY;

function validate(values: Values) {
  const errors: Partial<Record<keyof Values, string>> = {};
  if (values.name.trim().length < 2) errors.name = "Sovg'a nomini kiriting";
  if (!values.image) errors.image = "Rasm tanlang";
  if (values.inShop && !values.coinPrice) errors.coinPrice = "Narxni kiriting";
  if (values.stock === null) errors.stock = "Sonini kiriting";
  return errors;
}

/** `gift` berilmasa, yangi sovg'a yaratiladi */
export function GiftFormModal({ gift, onClose }: { gift?: Gift; onClose: () => void }) {
  const { values, errors, set, handle } = useForm<Values>(gift ? { ...gift, inShop: gift.coinPrice !== null } : EMPTY, validate);
  const { run, pending } = useAction();

  const submit = handle(async ({ name, image, inShop, coinPrice, stock, active }) => {
    const saved = await run(
      () => saveGift({ id: gift?.id, name: name.trim(), image, coinPrice: inShop ? coinPrice : null, stock: stock!, active }),
      gift ? "Sovg'a saqlandi" : "Sovg'a qo'shildi",
    );
    if (saved) onClose();
  });

  return (
    <Modal open onClose={onClose} title={gift ? "Sovg'ani tahrirlash" : "Yangi sovg'a"} size="lg" footer={<><Button variant="ghost" onClick={onClose}>Bekor qilish</Button><Button loading={pending} onClick={() => submit()}>Saqlash</Button></>}>
      <form onSubmit={submit} noValidate className="grid gap-5 sm:grid-cols-[15rem_1fr]">
        <ImageUpload label="Rasm" value={values.image} error={errors.image} onChange={(image) => set("image", image)} />
        <div className="space-y-4">
          <Input label="Nomi" value={values.name} error={errors.name} maxLength={60} onChange={(event) => set("name", event.target.value)} />
          <Toggle label="Coin do'konida sotiladi" checked={values.inShop} onChange={(inShop) => set("inShop", inShop)} />
          <div className="grid gap-4 min-[420px]:grid-cols-2">
            {values.inShop && <NumberInput label="Narxi, coin" value={values.coinPrice} error={errors.coinPrice} onChange={(coinPrice) => set("coinPrice", coinPrice)} />}
            <NumberInput label="Ombordagi soni" value={values.stock} error={errors.stock} onChange={(stock) => set("stock", stock)} />
          </div>
          <Toggle label="Faol: ustalarga ko'rinadi" checked={values.active} onChange={(active) => set("active", active)} />
        </div>
        <button type="submit" hidden aria-hidden />
      </form>
    </Modal>
  );
}
