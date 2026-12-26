type Metal = { light: string; mid: string; dark: string; text: string };

/** Bosqich metallari: plastinka, medal va shohsupa bir xil rangdan foydalanadi */
export const METALS = {
  bronza: { light: "#d99a6c", mid: "#a9683c", dark: "#6b3b1d", text: "#1c0f07" },
  kumush: { light: "#dfe1e5", mid: "#a4a8af", dark: "#686c74", text: "#121316" },
  oltin: { light: "#f3d673", mid: "#d4af37", dark: "#8f6c17", text: "#17130a" },
  platina: { light: "#f4f6f8", mid: "#c3cad2", dark: "#7f8791", text: "#121316" },
} satisfies Record<string, Metal>;

/** Bosqich nomi bo'yicha metall. Admin qo'shgan yangi bosqichniki o'zi tanlagan rangdan chiqadi. */
export function metalOf(level: string, color?: string): Metal {
  const known = METALS[level.toLowerCase() as keyof typeof METALS];
  if (known || !color) return known ?? METALS.kumush;
  return { light: `color-mix(in oklab, ${color} 60%, white)`, mid: color, dark: `color-mix(in oklab, ${color} 60%, black)`, text: METALS.kumush.text };
}
