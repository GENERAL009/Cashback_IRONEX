import { cn } from "@/lib/cn";

/** IRONEX belgisi: ikki tom cho'qqisi */
export function RoofMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 36" className={className} aria-hidden>
      <path d="M0 36 44 4 58 14 47 18 24 36Z" fill="#e5c257" />
      <path d="M44 4 58 14 47 18 38 25 36 14Z" fill="#a37f22" />
      <path d="M40 36 76 0 120 36H98L76 16 66 25 56 28 50 36Z" fill="#d4af37" />
      <path d="M76 0 120 36H98L76 16Z" fill="#b08a26" />
    </svg>
  );
}

export function Logo({ className, withProduct = false }: { className?: string; withProduct?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-3", className)}>
      <svg viewBox="0 0 170 62" className="h-9 w-auto" role="img" aria-label="IRONEX">
        <g transform="translate(35 0) scale(.82)">
          <path d="M0 36 44 4 58 14 47 18 24 36Z" fill="#e5c257" />
          <path d="M44 4 58 14 47 18 38 25 36 14Z" fill="#a37f22" />
          <path d="M40 36 76 0 120 36H98L76 16 66 25 56 28 50 36Z" fill="#d4af37" />
          <path d="M76 0 120 36H98L76 16Z" fill="#b08a26" />
        </g>
        <g fill="none" stroke="#f5f5f2" strokeWidth="6.4" strokeLinejoin="miter">
          <path d="M4 36V62" />
          <path d="M15.200 62V39.200H33Q37 39.200 37 43.200V47.500Q37 51.500 33 51.500H15.200M29 51.500 38 62" />
          <path d="M51 39.200H65Q69.800 39.200 69.800 44V54Q69.800 58.800 65 58.800H51Q46.200 58.800 46.200 54V44Q46.200 39.200 51 39.200Z" />
          <path d="M80.200 62V40L101.800 58V36" />
          <path d="M134 39.200H113.200V58.800H134M113.200 49H131" />
          <path d="M140 36.500 166 61.500M166 36.500 140 61.500" />
        </g>
      </svg>
      {withProduct && (
        <span className="border-l border-gold/70 pl-3 text-base font-medium leading-6">Cashback</span>
      )}
    </span>
  );
}
