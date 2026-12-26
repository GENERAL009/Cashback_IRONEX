"use client";

import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/field";
import { api } from "@/lib/api/client";
import { useAction } from "@/lib/use-action";
import { MIN_PASSWORD, PASSWORD_ERROR, useForm } from "@/lib/use-form";

const EMPTY = { current: "", next: "", repeat: "" };

function validate({ current, next, repeat }: typeof EMPTY) {
  return {
    ...(!current && { current: "Hozirgi parolni kiriting" }),
    ...(next.length < MIN_PASSWORD && { next: PASSWORD_ERROR }),
    ...(repeat !== next && { repeat: "Parollar bir xil emas" }),
  };
}

/** Xodim o'z parolini almashtiradi. Ustada parol yo'q, u kod bilan kiradi. */
export function PasswordForm({ onDone }: { onDone: () => void }) {
  const { values, errors, set, handle } = useForm(EMPTY, validate);
  const { run, pending } = useAction();
  const field = (key: keyof typeof EMPTY, label: string, autoComplete: string) => (
    <PasswordInput label={label} autoComplete={autoComplete} value={values[key]} error={errors[key]} onChange={(event) => set(key, event.target.value)} />
  );
  const submit = handle(async ({ current, next }) => {
    if (await run(() => api.POST("/api/v1/auth/password", { body: { old_password: current, new_password: next } }), "Parol almashtirildi")) onDone();
  });
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {field("current", "Hozirgi parol", "current-password")}
      {field("next", "Yangi parol", "new-password")}
      {field("repeat", "Yangi parolni takrorlang", "new-password")}
      <Button type="submit" loading={pending}>Almashtirish</Button>
    </form>
  );
}
