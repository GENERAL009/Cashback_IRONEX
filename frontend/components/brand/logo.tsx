import { cn } from "@/lib/cn";

/** IRONEX belgisi, 55.4 × 55 maydonda. Favikon (app/icon.svg) ham shu shakl. */
export const MARK = "M0 0H8V46.9H31.7V31.8H20.1A4.1 4.1 0 0 1 16 27.7V4.1A4.1 4.1 0 0 1 20.1 0H51.3A4.1 4.1 0 0 1 55.4 4.1V55H47.4V8.1H24V23.7H35.5A4.1 4.1 0 0 1 39.6 27.8V55H4.1A4.1 4.1 0 0 1 0 50.9Z";

/** I, R, O, N, E, X harflari, belgi bilan bir koordinatada */
const LETTERS = [
  "M74 9.2H81.6V45.8H74Z",
  "M89.3 9.2H120.9C127.6 9.2 129.7 11.6 129.7 17V22.8C129.7 26.4 128.4 28.3 126 29.1C128.5 29.9 129.9 31.8 129.9 35.3V45.8H122.4V35.8C122.4 32.7 121.3 31.4 118.6 31.4H96.8V45.8H89.3ZM96.8 14.4V26.8H118.3C121.3 26.8 122.4 25.5 122.4 22.7V18.5C122.4 15.7 121 14.4 117.5 14.4Z",
  "M146 9.2H170.2C177.4 9.2 179.8 11.9 179.8 18V37C179.8 43.1 177.4 45.8 170.2 45.8H146C139 45.8 136.7 43.1 136.7 37V18C136.7 11.9 139 9.2 146 9.2ZM149.8 14.4C145.6 14.4 144.2 15.7 144.2 19.1V35.9C144.2 39.3 145.6 40.6 149.8 40.6H166.6C170.9 40.6 172.3 39.3 172.3 35.9V19.1C172.3 15.7 170.9 14.4 166.6 14.4Z",
  "M187.1 9.2H195.1L219.9 36.4V9.2H227.2V45.8H219.7L194.4 19.1V45.8H187.1Z",
  "M234.9 9.2H274.1V14.4H242.5V25H261.8V29.9H242.5V40.5H274.1V45.8H234.9Z",
  "M279.9 9.2H289L301.5 22.7L314.2 9.2H323L306.2 27.2L323.4 45.8H314.2L301.5 32.2L289 45.8H279.4L296.7 27.6Z",
];

/** To'liq logotip bitta yo'lda. PDF ham shundan chizadi. */
export const LOGO = { path: MARK + LETTERS.join(""), width: 323.4, height: 55 };

/** Faqat belgi, yozuvsiz */
export function LogoMark({ className }: { className?: string }) {
  return <svg viewBox="0 0 55.4 55" fill="currentColor" className={cn("text-brand", className)} aria-hidden><path d={MARK} /></svg>;
}

export function Logo({ className, withProduct = false }: { className?: string; withProduct?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-3", className)}>
      <svg viewBox={`0 0 ${LOGO.width} ${LOGO.height}`} fill="currentColor" className="h-6 w-auto shrink-0 text-brand sm:h-7" role="img" aria-label="IRONEX">
        <path d={LOGO.path} />
      </svg>
      {withProduct && (
        <span className="border-l border-gold/70 pl-3 text-base font-medium leading-6">Cashback</span>
      )}
    </span>
  );
}
