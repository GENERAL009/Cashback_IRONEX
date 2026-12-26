"use client";

import { Ticket } from "lucide-react";
import { useState } from "react";
import { UstaHeader } from "@/components/layout/usta-header";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { api, unwrap } from "@/lib/api/client";
import { useIdempotent } from "@/lib/api/idempotency";
import { $api } from "@/lib/api/query";
import type { RedeemResult } from "@/lib/api/types";
import { formatNumber, formatRate } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { useForm } from "@/lib/use-form";

const MIN_CODE = 7;

function resultText({ type, value }: RedeemResult) {
  if (type === "coin") return `Hamyoningizga ${formatNumber(value)} coin tushdi.`;
  if (type === "spin") return `Ruletkada ${value} ta qo'shimcha spin ochildi.`;
  return `Keyingi bitta zakazga +${formatRate(value)} cashback qo'shiladi.`;
}

export function PromoRedeem() {
  const { values, errors, set, handle } = useForm({ code: "" }, ({ code }): { code?: string } =>
    code.trim().length < MIN_CODE ? { code: "Kodni to'liq kiriting" } : {});
  const { data: boost } = $api.useQuery("get", "/api/v1/usta/promocodes/active");
  const [redeemed, setRedeemed] = useState<{ code: string; result: RedeemResult } | null>(null);
  const { run, pending } = useAction();
  const send = useIdempotent();

  const submit = handle(({ code: typed }) => run(async () => {
    const code = typed.trim().toUpperCase();
    setRedeemed(null);
    const result = await send((header) => unwrap(api.POST("/api/v1/usta/promocodes/redeem", { params: { header }, body: { code } })));
    setRedeemed({ code, result });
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
            <p className="mt-1">{resultText(redeemed.result)}</p>
            {redeemed.result.type === "spin" && <ButtonLink href="/kabinet/ruletka" className="mt-4">Ruletkaga o'tish</ButtonLink>}
          </div>
        )}
        {boost && boost.rate_boost_bps > 0 && !redeemed && (
          <p className="rounded-lg border border-line bg-card p-4">Faol promokod: keyingi zakazingizga <strong className="text-gold-light">+{formatRate(boost.rate_boost_bps)}</strong> cashback qo'shiladi.</p>
        )}
        <p className="text-small text-muted">Kodlar IRONEX Telegram kanalida va aksiyalarda beriladi. Bitta kod odatda bir marta ishlaydi.</p>
      </div>
    </>
  );
}
