/** Server va brauzerda bir xil chiqishi uchun Intl emas, o'z formatlarimiz. */

const NBSP = "\u00a0";
export const MONTHS = [
  "Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun",
  "Iyul", "Avgust", "Sentabr", "Oktabr", "Noyabr", "Dekabr",
];
export const MONTHS_SHORT = ["Yan", "Fev", "Mar", "Apr", "May", "Iyun", "Iyul", "Avg", "Sen", "Okt", "Noy", "Dek"];
const TASHKENT_OFFSET_MS = 5 * 60 * 60 * 1000;

export function formatNumber(value: number) {
  const digits = Math.abs(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  return value < 0 ? `−${digits}` : digits;
}

/** 1234.5 -> "1 234,5". Oxiridagi nollar yozilmaydi. */
export function formatDecimal(value: number, digits = 2) {
  const [whole, fraction] = value.toFixed(digits).split(".");
  const tail = fraction?.replace(/0+$/, "");
  return formatNumber(Number(whole)) + (tail ? `,${tail}` : "");
}

export function formatSigned(value: number) {
  return value > 0 ? `+${formatNumber(value)}` : formatNumber(value);
}

/** 128 400 000 -> "128,4 mln" */
export function formatMillions(value: number) {
  return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "").replace(".", ",")}${NBSP}mln`;
}

/** Grafik va jamlama uchun: 742 000 000 -> "742 mln", 6 811 000 000 -> "6,81 mlrd" */
export function formatCompact(value: number) {
  if (value < 1_000_000_000) return formatMillions(value);
  return `${Number((value / 1_000_000_000).toFixed(2)).toString().replace(".", ",")}${NBSP}mlrd`;
}

/** 250 -> "2,5%" */
export function formatRate(bps: number) {
  return `${(bps / 100).toString().replace(".", ",")}%`;
}

/** "+998901234567" -> "+998 90 123 45 67" */
export function formatPhone(phone: string) {
  const match = phone.match(/^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/);
  return match ? ["+998", ...match.slice(1)].join(NBSP) : phone;
}

/** getUTC* usullari Toshkent vaqtini beradigan sana */
export function tashkent(iso: string) {
  return new Date(new Date(iso).getTime() + TASHKENT_OFFSET_MS);
}

const pad = (value: number) => value.toString().padStart(2, "0");

export function formatDate(iso: string) {
  const date = tashkent(iso);
  return `${pad(date.getUTCDate())}.${pad(date.getUTCMonth() + 1)}.${date.getUTCFullYear()}`;
}

export function formatTime(iso: string) {
  const date = tashkent(iso);
  return `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
}

export function formatDateTime(iso: string) {
  return `${formatDate(iso)}, ${formatTime(iso)}`;
}

/** Bugungi yozuvda faqat soat, eskisida sana ham ko'rinadi */
export function formatRecent(iso: string) {
  return formatDate(iso) === formatDate(new Date().toISOString()) ? formatTime(iso) : `${formatDate(iso).slice(0, 5)}, ${formatTime(iso)}`;
}

/** "Bekzod Rahimov" -> "Bekzod R." */
export function shortName(name: string) {
  const [first, last] = name.split(" ");
  return last ? `${first} ${last[0]}.` : first;
}

export function initials(name: string) {
  return name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
}

