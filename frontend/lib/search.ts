/** Matnni ism bo'yicha, raqamlarni telefon bo'yicha qidiradi */
export function matches(query: string, texts: string[], phone = "") {
  const text = query.trim().toLowerCase();
  if (!text) return true;
  const digits = query.replace(/\D/g, "");
  return texts.some((value) => value.toLowerCase().includes(text)) || (digits.length > 2 && phone.includes(digits));
}

/** Yorliqlar lug'atidan filtr variantlari */
export function toOptions(labels: Record<string, string | { text: string }>) {
  return Object.entries(labels).map(([value, label]) => ({ value, label: typeof label === "string" ? label : label.text }));
}
