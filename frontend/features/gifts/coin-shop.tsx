"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { CoinAmount, CoinIcon } from "@/components/brand/coin";
import { Button } from "@/components/ui/button";
import { DetailList } from "@/components/ui/card";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { claimGift, findMe } from "@/lib/demo/actions";
import { useDemo } from "@/lib/demo/store";
import type { Gift } from "@/lib/domain/types";
import { formatNumber } from "@/lib/format";
import { GiftImage } from "./gift-image";

type ShopGift = Gift & { coinPrice: number };

function ProductCard({ gift, balance, onBuy }: { gift: ShopGift; balance: number; onBuy: () => void }) {
  const missing = gift.coinPrice - balance;
  return (
    <article className="panel flex flex-col overflow-hidden">
      <GiftImage src={gift.image} alt="" className="aspect-[4/3]" />
      <div className="flex flex-1 flex-col gap-2 border-t border-line p-3.5 sm:p-4">
        <h3 className="font-semibold leading-5">{gift.name}</h3>
        <CoinAmount amount={gift.coinPrice} className="text-h3 font-bold" />
        <div className="mt-auto pt-1.5">
          {gift.stock < 1 ? <p className="flex min-h-12 items-center text-muted">Tugadi</p>
            : missing > 0 ? (
              <p className="flex min-h-12 items-center rounded-md border border-line bg-surface px-3 text-small leading-4.5 text-muted">
                <span><strong className="num text-gold-light">{formatNumber(missing)}</strong> coin yetmayapti</span>
              </p>
            ) : <Button block className="min-h-12" onClick={onBuy}>Almashtirish</Button>}
        </div>
      </div>
    </article>
  );
}

export function CoinShop() {
  const me = useDemo(findMe);
  const gifts = useDemo((state) => state.gifts);
  const [selected, setSelected] = useState<ShopGift | null>(null);
  const claimId = useRef("");
  const router = useRouter();
  const products = gifts.filter((gift): gift is ShopGift => gift.active && gift.coinPrice !== null);

  return (
    <>
      <div className="panel mb-4 flex items-center gap-4 p-4">
        <CoinIcon size={48} />
        <div>
          <p className="text-small text-muted">Balans</p>
          <p className="num text-[1.75rem] font-extrabold leading-8">{formatNumber(me.balance)}</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {products.map((gift) => <ProductCard key={gift.id} gift={gift} balance={me.balance} onBuy={() => setSelected(gift)} />)}
      </div>
      <p className="mt-4 text-small text-muted">Coin naqd pulga yechilmaydi. Uni faqat sovg'a va tovarlarga almashtirish mumkin.</p>
      <ConfirmationDialog
        open={selected !== null}
        onClose={() => {
          setSelected(null);
          if (claimId.current) router.push(`/kabinet/sovgalar/${claimId.current}`);
        }}
        title="Almashtirishni tasdiqlang"
        confirmLabel="Almashtirish"
        success="So'rov yuborildi, coin yechildi"
        onConfirm={async () => {
          claimId.current = await claimGift(selected!.id, "shop");
        }}
      >
        {selected && (
          <DetailList
            items={[
              ["Tovar", <span key="n" className="text-ink">{selected.name}</span>],
              ["Narxi", <CoinAmount key="p" amount={selected.coinPrice} className="text-ink" />],
              ["Qoladi", <CoinAmount key="r" amount={Math.max(0, me.balance - selected.coinPrice)} className="text-ink" />],
            ]}
          />
        )}
      </ConfirmationDialog>
    </>
  );
}
