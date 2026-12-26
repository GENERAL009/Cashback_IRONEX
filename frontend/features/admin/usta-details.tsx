"use client";

import type { ReactNode } from "react";
import { CoinAmount } from "@/components/brand/coin";
import { LevelPlate } from "@/components/brand/level";
import { DetailList } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { PhoneLink } from "@/components/ui/phone-link";
import { QueryView } from "@/components/ui/query-view";
import { ListSkeleton } from "@/components/ui/states";
import { StatusBadge } from "@/components/ui/status-badge";
import { TransactionList } from "@/features/wallet/transaction-list";
import { $api } from "@/lib/api/query";
import type { UstaDetail } from "@/lib/api/types";
import { USER_STATUS } from "@/lib/domain/labels";
import { formatDate, formatNumber, formatRate } from "@/lib/format";

const LAST_ENTRIES = 5;

function Profile({ usta }: { usta: UstaDetail }) {
  const { next_level: next, personal_rate_bps: personal } = usta;
  return (
    <div className="grid gap-5 sm:grid-cols-[8.5rem_1fr]">
      <div className="flex items-center gap-4 sm:block">
        <LevelPlate level={{ name: usta.level_name, rate_bps: personal ?? usta.rate_bps }} className="w-24 sm:w-full" />
        <p className="text-small text-muted sm:mt-3 sm:text-center">
          {next ? <>{next.name}gacha <span className="num text-ink">{formatNumber(next.remaining)}</span> ball</> : "Eng yuqori bosqich"}
        </p>
      </div>
      <DetailList
        items={[
          ["Holat", <StatusBadge key="status" {...USER_STATUS[usta.status]} />],
          ["Telefon", <PhoneLink key="phone" phone={usta.phone} />],
          ["Hudud", [usta.region, usta.district].filter(Boolean).join(", ")],
          ["Tajriba", `${usta.experience_years} yil`],
          ["Balans", <CoinAmount key="balance" amount={usta.coin_balance} />],
          ["Kutilayotgan coin", <CoinAmount key="pending" amount={usta.coin_pending} />],
          ["Ball", <span key="ball" className="num">{formatNumber(usta.ball)}</span>],
          ["Cashback foizi", personal === null ? formatRate(usta.rate_bps ?? 0) : `${formatRate(personal)}, shaxsiy`],
          ["Mijozlari", formatNumber(usta.clients_count)],
          ["Bajarilgan zakazlar", <span key="orders" className="num">{formatNumber(usta.orders_count)} ta, {formatNumber(usta.sales_amount)} so'm</span>],
          ["Referal kod", <span key="code" className="num">{usta.referral_code}</span>],
          ["Telegram", usta.telegram_linked ? "Ulangan" : "Ulanmagan"],
          ["Ro'yxatdan o'tgan", <span key="date" className="num">{formatDate(usta.created_at)}</span>],
        ]}
      />
    </div>
  );
}

function LastEntries({ ustaId }: { ustaId: string }) {
  const { data } = $api.useQuery("get", "/api/v1/staff/ustas/{usta_id}/wallet-entries", { params: { path: { usta_id: ustaId }, query: { limit: LAST_ENTRIES } } });
  if (!data?.items.length) return null;
  return (
    <section className="mt-6">
      <h3 className="font-semibold">So'nggi coin harakatlari</h3>
      <div className="-mx-4 sm:-mx-5"><TransactionList transactions={data.items} /></div>
    </section>
  );
}

/** Usta kartasi: ustalar ro'yxatida va reytingda bir xil ochiladi */
export function UstaDetailsModal({ usta: { id, name }, footer, onClose }: { usta: { id: string; name: string }; footer?: ReactNode; onClose: () => void }) {
  const query = $api.useQuery("get", "/api/v1/staff/ustas/{usta_id}", { params: { path: { usta_id: id } } });
  return (
    <Modal open onClose={onClose} title={name} size="lg" footer={footer}>
      <QueryView query={query} skeleton={<ListSkeleton rows={8} />}>
        {(usta) => <><Profile usta={usta} /><LastEntries ustaId={id} /></>}
      </QueryView>
    </Modal>
  );
}
