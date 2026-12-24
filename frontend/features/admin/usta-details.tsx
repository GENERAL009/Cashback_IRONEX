import { CoinAmount } from "@/components/brand/coin";
import { LevelPlate } from "@/components/brand/level";
import { DetailList } from "@/components/ui/card";
import { PhoneLink } from "@/components/ui/phone-link";
import { StatusBadge } from "@/components/ui/status-badge";
import { USTA_STATUS } from "@/lib/domain/labels";
import { levelProgress } from "@/lib/domain/rules";
import type { Level, Usta } from "@/lib/domain/types";
import { formatDate, formatNumber, formatRate } from "@/lib/format";

export function UstaDetails({ usta, levels }: { usta: Usta; levels: Level[] }) {
  const { current, next, remaining } = levelProgress(levels, usta.level, usta.ball);
  return (
    <div className="grid gap-5 sm:grid-cols-[8.5rem_1fr]">
      <div className="flex items-center gap-4 sm:block">
        <LevelPlate level={current} className="w-24 sm:w-full" />
        <p className="text-small text-muted sm:mt-3 sm:text-center">
          {next ? <>{next.name}gacha <span className="num text-ink">{formatNumber(remaining)}</span> ball</> : "Eng yuqori bosqich"}
        </p>
      </div>
      <DetailList
        items={[
          ["Holat", <StatusBadge key="status" tone={USTA_STATUS[usta.status].tone}>{USTA_STATUS[usta.status].text}</StatusBadge>],
          ["Telefon", <PhoneLink key="phone" phone={usta.phone} />],
          ["Hudud", usta.region],
          ["Tajriba", `${usta.experience} yil`],
          ["Balans", <CoinAmount key="balance" amount={usta.balance} />],
          ["Kutilayotgan coin", <CoinAmount key="pending" amount={usta.pending} />],
          ["Ball", <span key="ball" className="num">{formatNumber(usta.ball)}</span>],
          ["Cashback foizi", formatRate(current.rateBps)],
          ["Shu oydagi zakazlar", usta.monthOrders],
          ["Ro'yxatdan o'tgan", <span key="date" className="num">{formatDate(usta.registeredAt)}</span>],
        ]}
      />
    </div>
  );
}
