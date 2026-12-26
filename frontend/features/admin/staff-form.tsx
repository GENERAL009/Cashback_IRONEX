"use client";

import { Button } from "@/components/ui/button";
import { Input, PasswordInput, PhoneInput, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { api } from "@/lib/api/client";
import type { StaffRole, StaffUser } from "@/lib/api/types";
import { optionsOf, STAFF_ROLE } from "@/lib/domain/labels";
import { useAction } from "@/lib/use-action";
import { isPhone, MIN_PASSWORD, PASSWORD_ERROR, PHONE_ERROR, useForm } from "@/lib/use-form";

const EMPTY = { name: "", phone: "", role: "operator" as StaffRole, password: "" };

/** `user` berilsa tahrirlash: telefon o'zgarmaydi, parol faqat almashtirish kerak bo'lsa yoziladi */
export function StaffFormModal({ user, onClose }: { user?: StaffUser; onClose: () => void }) {
  const { values, errors, set, handle } = useForm(
    user ? { ...EMPTY, name: user.full_name, phone: user.phone, role: user.role as StaffRole } : EMPTY,
    ({ name, phone, password }) => ({
      ...(name.trim().length < 3 && { name: "Ism va familiyani kiriting" }),
      ...(!isPhone(phone) && { phone: PHONE_ERROR }),
      ...((!user || password) && password.length < MIN_PASSWORD && { password: PASSWORD_ERROR }),
    }),
  );
  const { run, pending } = useAction();

  const submit = handle(async ({ name, phone, role, password }) => {
    const body = { full_name: name.trim(), role };
    const saved = await run(
      () => user
        ? api.PATCH("/api/v1/staff/users/{user_id}", { params: { path: { user_id: user.id } }, body: { ...body, ...(password && { password }) } })
        : api.POST("/api/v1/staff/users", { body: { ...body, phone, password } }),
      user ? "Xodim ma'lumotlari saqlandi" : "Xodim qo'shildi",
    );
    if (saved) onClose();
  });

  return (
    <Modal open onClose={onClose} title={user ? "Xodimni tahrirlash" : "Yangi xodim"} size="sm" footer={<><Button variant="ghost" onClick={onClose}>Bekor qilish</Button><Button loading={pending} onClick={() => submit()}>{user ? "Saqlash" : "Qo'shish"}</Button></>}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Input label="Ism va familiya" maxLength={100} value={values.name} error={errors.name} onChange={(event) => set("name", event.target.value)} />
        <PhoneInput label="Telefon" value={values.phone} error={errors.phone} disabled={user !== undefined} onChange={(phone) => set("phone", phone)} />
        <Select label="Roli" options={optionsOf(STAFF_ROLE)} value={values.role} hint={values.role === "admin" ? "Coin beradi, bosqich, ruletka va promokodlarni o'zgartiradi" : "Ariza, zakaz va sovg'alar bilan ishlaydi"} onChange={(event) => set("role", event.target.value as StaffRole)} />
        <PasswordInput label={user ? "Yangi parol (ixtiyoriy)" : "Parol"} autoComplete="new-password" value={values.password} error={errors.password} hint={user ? undefined : "Xodim kirgach, uni o'zi almashtirsin"} onChange={(event) => set("password", event.target.value)} />
        <button type="submit" hidden aria-hidden />
      </form>
    </Modal>
  );
}
