const KEY = "ironex.order-prices";

export type Prices = Record<string, number | null>;

/** Oxirgi zakazda yozilgan narxlar. Faqat xodimning shu brauzerida turadi. */
export function savedPrices(): Prices {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}

export function savePrices(prices: Prices) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...savedPrices(), ...prices }));
  } catch {
    // Brauzer saqlashga ruxsat bermasa, narx keyingi safar qo'lda yoziladi
  }
}
