const RIDGES = "repeating-linear-gradient(90deg, rgb(0 0 0 / .28) 0 1px, transparent 1px 5px, rgb(255 255 255 / .3) 7px 9px, transparent 11px 21px, rgb(0 0 0 / .22) 24px 28px)";

/** Profnastil shaklidagi progress chizig'i */
export function ProgressBar({ percent, label }: { percent: number; label: string }) {
  return (
    <div className="flex items-center gap-3">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="corrugated relative h-7 flex-1 overflow-hidden rounded-b-sm bg-line"
      >
        <div
          className="h-full transition-[width] duration-500"
          style={{ width: `${percent}%`, background: `${RIDGES}, linear-gradient(180deg, #f0d272, #d4af37 45%, #a9831f)` }}
        />
      </div>
      <span className="num w-12 text-right text-h3 font-bold">{percent}%</span>
    </div>
  );
}
