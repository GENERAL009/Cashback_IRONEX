/** Odam ko'rmaydigan maydon. Uni faqat spam bot to'ldiradi va server bunday so'rovni saqlamaydi. */
export function Honeypot({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[999rem]" value={value} onChange={(event) => onChange(event.target.value)} />
  );
}
