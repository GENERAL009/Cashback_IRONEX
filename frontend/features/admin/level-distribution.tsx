import { LevelBadge } from "@/components/brand/level";
import { Card } from "@/components/ui/card";
import type { StaffLevel } from "@/lib/api/types";
import { formatNumber } from "@/lib/format";

/** Ustalar bosqichlar bo'yicha: har bir qatorda son va ulush yozilgan */
export function LevelDistribution({ levels }: { levels: StaffLevel[] }) {
  const total = levels.reduce((sum, level) => sum + level.usta_count, 0);
  return (
    <Card title="Bosqichlar taqsimoti">
      <ul className="space-y-4">
        {levels.map(({ id, name, color, usta_count: count }) => {
          const share = total ? Math.round((count / total) * 100) : 0;
          return (
            <li key={id}>
              <div className="mb-1.5 flex items-center justify-between gap-3">
                <LevelBadge name={name} color={color} />
                <span className="num"><strong>{formatNumber(count)}</strong> <span className="text-muted">({share}%)</span></span>
              </div>
              <div className="h-2.5 rounded-r-sm bg-surface" aria-hidden>
                <div className="h-full rounded-r-sm bg-gold" style={{ width: `${share}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
