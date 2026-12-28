/** Rangni oqartiradi yoki qoraytiradi: 0 o'zi, 1 oq, -1 qora */
export function shade(hex: string, amount: number) {
  const channels = [1, 3, 5].map((at) => {
    const value = Number.parseInt(hex.slice(at, at + 2), 16);
    const mixed = amount < 0 ? value * (1 + amount) : value + (255 - value) * amount;
    return Math.round(mixed).toString(16).padStart(2, "0");
  });
  return `#${channels.join("")}`;
}

/** Och rangni yana oqartirib bo'lmaydi: uning hajmi soya bilan ko'rsatiladi */
export function isLight(hex: string) {
  const [red, green, blue] = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
  return red * 0.3 + green * 0.59 + blue * 0.11 > 150;
}
