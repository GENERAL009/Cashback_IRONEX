"use client";

import { useState } from "react";
import { CoinIcon } from "@/components/brand/coin";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/field";
import { NumberInput } from "@/components/ui/number-input";
import { coinsFor, SOM_PER_BALL } from "@/lib/domain/rules";
import { formatNumber, formatRate } from "@/lib/format";
import type { LevelDraft } from "./level-settings";
import { toOptions, useCategories } from "./lists";

/** Saqlanmagan foizlar bilan ham hisoblaydi: admin natijani oldindan ko'radi */
export function CashbackCalculator({ levels }: { levels: LevelDraft[] }) {
  const categories = useCategories();
  const [amount, setAmount] = useState<number | null>(24_000_000);
  const [levelId, setLevelId] = useState((levels.at(1) ?? levels[0])?.id ?? "");
  const [categoryId, setCategoryId] = useState("");
  const level = levels.find(({ id }) => id === levelId);
  const rate = level?.category_rates[categoryId] ?? level?.rate_bps ?? 0;

  return (
    <Card title="Hisoblab ko'rish" className="border-t-2 border-t-gold">
      <div className="space-y-4">
        <NumberInput label="Zakaz summasi, so'm" value={amount} onChange={setAmount} />
        <Select label="Usta bosqichi" options={toOptions(levels)} value={levelId} onChange={(event) => setLevelId(event.target.value)} />
        <Select label="Mahsulot" placeholder="Asosiy foiz bo'yicha" options={toOptions(categories)} value={categoryId} onChange={(event) => setCategoryId(event.target.value)} />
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
