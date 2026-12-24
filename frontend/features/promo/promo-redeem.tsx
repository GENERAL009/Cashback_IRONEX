"use client";

import { Ticket } from "lucide-react";
import { useState } from "react";
import { UstaHeader } from "@/components/layout/usta-header";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { redeemPromo } from "@/lib/demo/actions";
import type { Promocode } from "@/lib/domain/types";
import { formatNumber, formatRate } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { useForm } from "@/lib/use-form";

function resultText(promo: Promocode) {
  if (promo.type === "coin") return `Hamyoningizga ${formatNumber(promo.value)} coin tushdi.`;
  if (promo.type === "spin") return `Ruletkada ${promo.value} ta qo'shimcha spin ochildi.`;
  return `Keyingi bitta zakazga +${formatRate(promo.value)} cashback qo'shiladi.`;
}

export function PromoRedeem() {
  const { values, errors, set, handle } = useForm({ code: "" }, ({ code }): { code?: string } =>
    code.trim().length < 7 ? { code: "Kodni to'liq kiriting" } : {});
  const [redeemed, setRedeemed] = useState<Promocode | null>(null);
  const { run, pending } = useAction();

  const submit = handle(({ code }) => run(async () => {
    setRedeemed(null);
    setRedeemed(await redeemPromo(code));
    set("code", "");
  }));

  return (
    <>
      <UstaHeader title="Promokod" back="/kabinet" />
      <div className="mx-auto max-w-lg space-y-4 pt-2">
        <Card>
          <form onSubmit={submit} noValidate className="space-y-4">
            <Input label="Promokod" icon={Ticket} placeholder="Masalan, OMADLI1" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={32} className="font-semibold uppercase tracking-wide placeholder:font-normal placeholder:normal-case placeholder:tracking-normal" value={values.code} error={redeemed ? undefined : errors.code} onChange={(event) => set("code", event.target.value)} />
            <Button type="submit" size="lg" block loading={pending}>Faollashtirish</Button>
          </form>
        </Card>
        {redeemed && (
          <div role="status" className="animate-rise rounded-lg border border-gold/50 bg-gold/10 p-5">
            <p className="font-bold text-gold-light">{redeemed.code} qabul qilindi</p>
            <p className="mt-1">{resultText(redeemed)}</p>
            {redeemed.type === "spin" && <ButtonLink href="/kabinet/ruletka" className="mt-4">Ruletkaga o'tish</ButtonLink>}
          </div>
        )}
        <p className="text-small text-muted">Kodlar IRONEX Telegram kanalida va aksiyalarda beriladi. Bitta kod odatda bir marta ishlaydi.</p>
      </div>
    </>
  );
}
