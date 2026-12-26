"use client";

import { Store } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { CoinAmount, CoinIcon } from "@/components/brand/coin";
import { Button } from "@/components/ui/button";
import { DetailList } from "@/components/ui/card";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { QueryView } from "@/components/ui/query-view";
import { EmptyState } from "@/components/ui/states";
import { api, unwrap } from "@/lib/api/client";
import { useIdempotent } from "@/lib/api/idempotency";
import { $api } from "@/lib/api/query";
import type { ShopGift } from "@/lib/api/types";
import { formatNumber } from "@/lib/format";
import { GiftImage } from "./gift-image";

const ALL = 100;
/** Keng ekranda birinchi qatorga sig'adigan tovarlar */
const FIRST_ROW = 4;
type Product = ShopGift & { coin_price: number };
const isForSale = (gift: ShopGift): gift is Product => gift.coin_price !== null;

function ProductCard({ product, balance, eager, onBuy }: { product: Product; balance: number; eager: boolean; onBuy: () => void }) {
  const missing = product.coin_price - balance;
  return (
    <article className="panel flex flex-col overflow-hidden">
      <GiftImage src={product.image_url} alt="" eager={eager} className="aspect-[4/3]" />
      <div className="flex flex-1 flex-col gap-2 border-t border-line p-3.5 sm:p-4">
        <h3 className="font-semibold leading-5">{product.name}</h3>
        <CoinAmount amount={product.coin_price} className="text-h3 font-bold" />
        <div className="mt-auto pt-1.5">
          {product.available < 1 ? <p className="flex min-h-12 items-center text-muted">Tugadi</p>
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

export function CoinShop({ balance }: { balance: number }) {
  const products = $api.useQuery("get", "/api/v1/usta/gifts", { params: { query: { limit: ALL } } });
  const [selected, setSelected] = useState<Product | null>(null);
  const claimId = useRef("");
  const send = useIdempotent();
  const router = useRouter();

  return (
    <>
      <div className="panel mb-4 flex items-center gap-4 p-4">
        <CoinIcon size={48} />
        <div>
          <p className="text-small text-muted">Balans</p>
          <p className="num text-[1.75rem] font-extrabold leading-8">{formatNumber(balance)}</p>
        </div>
      </div>
      <QueryView query={products}>
        {({ items }) => items.length === 0 ? <EmptyState icon={Store} title="Do'kon hozircha bo'sh" text="Yangi tovarlar tez orada qo'shiladi." /> : (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {items.filter(isForSale).map((product, index) => <ProductCard key={product.id} product={product} balance={balance} eager={index < FIRST_ROW} onBuy={() => setSelected(product)} />)}
          </div>
        )}
      </QueryView>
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
          const { claim } = await send((header) => unwrap(api.POST("/api/v1/usta/gifts/{gift_id}/buy", { params: { header, path: { gift_id: selected!.id } } })));
          claimId.current = claim.id;
        }}
      >
        {selected && (
          <DetailList
            items={[
              ["Tovar", <span key="name" className="text-ink">{selected.name}</span>],
              ["Narxi", <CoinAmount key="price" amount={selected.coin_price} className="text-ink" />],
              ["Qoladi", <CoinAmount key="rest" amount={Math.max(0, balance - selected.coin_price)} className="text-ink" />],
            ]}
          />
        )}
      </ConfirmationDialog>
    </>
  );
}
