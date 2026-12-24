"use client";

import { useState } from "react";
import { CoinIcon } from "@/components/brand/coin";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/field";
import { NumberInput } from "@/components/ui/number-input";
import { PRODUCT_OPTIONS } from "@/features/clients/client-form";
import { coinsFor, findLevel, rateFor, SOM_PER_BALL } from "@/lib/domain/rules";
import type { Level, LevelKey, ProductKey } from "@/lib/domain/types";
import { formatNumber, formatRate } from "@/lib/format";

/** Saqlanmagan foizlar bilan ham hisoblaydi: admin natijani oldindan ko'radi */
export function CashbackCalculator({ levels }: { levels: Level[] }) {
  const [amount, setAmount] = useState<number | null>(24_000_000);
  const [levelKey, setLevelKey] = useState<LevelKey>("kumush");
  const [product, setProduct] = useState<ProductKey | "">("");
  const rate = rateFor(findLevel(levels, levelKey), product || undefined);

  return (
    <Card title="Hisoblab ko'rish" className="border-t-2 border-t-gold">
      <div className="space-y-4">
        <NumberInput label="Zakaz summasi, so'm" value={amount} onChange={setAmount} />
        <Select label="Usta bosqichi" options={levels.map(({ key, name }) => ({ value: key, label: name }))} value={levelKey} onChange={(event) => setLevelKey(event.target.value as LevelKey)} />
        <Select label="Mahsulot" placeholder="Asosiy foiz bo'yicha" options={PRODUCT_OPTIONS} value={product} onChange={(event) => setProduct(event.target.value as ProductKey | "")} />
        <output className="block rounded-md border border-gold/45 bg-gold/8 p-4 text-center">
          <span className="block text-muted">{formatRate(rate)} cashback</span>
          <span className="mt-1.5 flex items-center justify-center gap-2.5">
            <CoinIcon size={32} />
            <span className="figure text-h1 font-extrabold text-gold-light">{formatNumber(coinsFor(amount ?? 0, rate))}</span>
            <span className="text-h3">coin</span>
          </span>
          <span className="mt-1 block text-small text-muted">va {formatNumber(Math.floor((amount ?? 0) / SOM_PER_BALL))} ball</span>
        </output>
      </div>
    </Card>
  );
}
