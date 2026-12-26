/** Kichik ro'yxatda brauzerning o'zi qidiradi: matn ism bo'yicha, raqamlar telefon bo'yicha */
export function matches(query: string, texts: string[], phone = "") {
  const text = query.trim().toLowerCase();
  if (!text) return true;
  const digits = query.replace(/\D/g, "");
  return texts.some((value) => value.toLowerCase().includes(text)) || (digits.length > 2 && phone.includes(digits));
}
