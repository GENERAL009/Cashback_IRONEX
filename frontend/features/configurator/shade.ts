/** Rangni oqartiradi yoki qoraytiradi: 0 o'zi, 1 oq, -1 qora */
export function shade(hex: string, amount: number) {
  const channels = [1, 3, 5].map((at) => {
    const value = Number.parseInt(hex.slice(at, at + 2), 16);
    const mixed = amount < 0 ? value * (1 + amount) : value + (255 - value) * amount;
    return Math.round(mixed).toString(16).padStart(2, "0");
  });
  return `#${channels.join("")}`;
}

/** Bezakli karnizlar tom rangida emas, doim och rangda */
export const CORNICE_HEX = "#e4ddcf";
