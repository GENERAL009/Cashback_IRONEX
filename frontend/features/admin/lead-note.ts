import type { Lead } from "@/lib/api/types";

/** Konfigurator izohida har qator bitta narsa: uy, mahsulotlar soni, listlar. Eski so'rovlarda gaplar va mahsulot nomi bor. */
export function linesOf({ note, category_name }: Lead) {
  const lines = [category_name, ...(note.includes("\n") ? note.split("\n") : note.replace(/\.$/, "").split(/\.\s+(?=[A-Z])/))].filter(Boolean);
  return lines.length ? lines : ["Izoh yo'q"];
}
