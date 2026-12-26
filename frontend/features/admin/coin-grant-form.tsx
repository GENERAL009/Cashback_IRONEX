"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DetailList } from "@/components/ui/card";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Input } from "@/components/ui/field";
import { NumberInput } from "@/components/ui/number-input";
import { api } from "@/lib/api/client";
import { useIdempotent } from "@/lib/api/idempotency";
import type { UstaDetail } from "@/lib/api/types";
import { formatNumber, formatPhone, formatSigned } from "@/lib/format";
import { useForm } from "@/lib/use-form";

export type GrantMode = "give" | "take";

const TEXTS = {
  give: { button: "Coin berish", title: "Coin berasizmi?", confirm: "Berish", success: "Coin berildi" },
  take: { button: "Qaytarib olish", title: "Coinni qaytarib olasizmi?", confirm: "Qaytarib olish", success: "Coin qaytarib olindi" },
};

const EMPTY = { coins: null as number | null, reason: "" };

function validate({ coins, reason }: typeof EMPTY, usta: UstaDetail, mode: GrantMode) {
  const taking = mode === "take";
  return {
    ...(!coins && { coins: "Coin miqdorini kiriting" }),
    ...(taking && (coins ?? 0) > usta.coin_balance && { coins: `Balansda ${formatNumber(usta.coin_balance)} bor` }),
    ...(reason.trim().length < 3 && { reason: "Sababni yozing" }),
  };
}

/** Coinni faqat admin beradi yoki qaytarib oladi, har biri sababi bilan tarixda qoladi */
export function CoinGrantForm({ usta, mode, onDone }: { usta: UstaDetail; mode: GrantMode; onDone: () => void }) {
  const { values, errors, set, handle } = useForm(EMPTY, (current) => validate(current, usta, mode));
  const [confirming, setConfirming] = useState(false);
  const send = useIdempotent();
  const giving = mode === "give";
  const texts = TEXTS[mode];
  const amount = (giving ? 1 : -1) * (values.coins ?? 0);

  return (
    <form onSubmit={handle(() => setConfirming(true))} noValidate className="space-y-4">
      <NumberInput label="Coin" className="text-h3 font-semibold" value={values.coins} error={errors.coins} hint="Bosqich va reyting ham shundan hisoblanadi" onChange={(coins) => set("coins", coins)} />
      <Input label="Sabab" placeholder={giving ? "Dekabr zakazlari uchun" : "Miqdor xato yozilgan"} hint="Usta buni o'z tarixida ko'radi" maxLength={255} value={values.reason} error={errors.reason} onChange={(event) => set("reason", event.target.value)} />
      <Button type="submit" size="lg" block variant={giving ? "primary" : "danger"}>{texts.button}</Button>

      <ConfirmationDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={texts.title}
        confirmLabel={texts.confirm}
        danger={!giving}
        success={texts.success}
        onConfirm={async () => {
          await send((header) => api.POST("/api/v1/staff/ustas/{usta_id}/coin-grants", {
            params: { header, path: { usta_id: usta.id } },
            body: { amount, reason: values.reason.trim() },
          }));
          onDone();
        }}
      >
        <div className="text-ink">
          <DetailList
            items={[
              ["Usta", `${usta.first_name} ${usta.last_name}`],
              ["Telefon", <span key="phone" className="num">{formatPhone(usta.phone)}</span>],
              ["Coin", <strong key="coin" className="num text-h3 text-gold-light">{formatSigned(amount)}</strong>],
              ["Yangi balansi", <span key="balance" className="num">{formatNumber(usta.coin_balance + amount)}</span>],
              ["Sabab", values.reason.trim()],
            ]}
          />
        </div>
      </ConfirmationDialog>
    </form>
  );
}
