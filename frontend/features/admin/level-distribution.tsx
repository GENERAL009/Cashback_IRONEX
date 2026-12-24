import { LevelBadge } from "@/components/brand/level";
import { Card } from "@/components/ui/card";
import type { Level, Usta } from "@/lib/domain/types";

/** Ustalar bosqichlar bo'yicha: har bir qatorda son va ulush yozilgan */
export function LevelDistribution({ ustas, levels }: { ustas: Usta[]; levels: Level[] }) {
  const rows = levels.map(({ key }) => ({ key, count: ustas.filter((usta) => usta.level === key).length }));
  const max = Math.max(1, ...rows.map(({ count }) => count));
  return (
    <Card title="Bosqichlar taqsimoti">
      <ul className="space-y-4">
        {rows.map(({ key, count }) => (
          <li key={key}>
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <LevelBadge level={key} />
              <span className="num"><strong>{count}</strong> <span className="text-muted">({ustas.length ? Math.round((count / ustas.length) * 100) : 0}%)</span></span>
            </div>
            <div className="h-2.5 rounded-r-sm bg-surface" aria-hidden>
              <div className="h-full rounded-r-sm bg-gold" style={{ width: `${(count / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
