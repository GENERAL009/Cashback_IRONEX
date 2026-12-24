import type { CashbackApproval, Client, Order, OrderStatus, PaymentStatus, ProductKey } from "@/lib/domain/types";
import { ME_ID, ustas } from "./ustas";

const at = (day: number, hour: number, minute = 0, month = 0, year = 2027) =>
  new Date(Date.UTC(year, month, day, hour - 5, minute)).toISOString();

const myClients: [string, ProductKey, Client["status"], string, string, string][] = [
  ["Aziz", "profnastil", "ordered", "+998935556677", at(20, 10, 20), "Tom uchun, 180 m²"],
  ["Nodira", "stellaj", "contacted", "+998901112244", at(19, 15, 5), "Ombor uchun 6 ta stellaj"],
  ["Sardor", "gibka", "new", "+998977778899", at(21, 9, 40), "Devor burchaklari"],
  ["Olim", "profnastil", "completed", "+998944443322", at(12, 11, 15), "Hovli tomi"],
  ["Kamola", "profnastil", "completed", "+998909876543", at(9, 14, 30), "Garaj tomi"],
  ["Dilshod", "profnastil", "completed", "+998933214567", at(5, 12, 10), "Panjara"],
  ["Jahongir", "rezka", "completed", "+998998765432", at(2, 9, 45), "Metall listlar"],
  ["Malika", "stellaj", "lost", "+998912223344", at(1, 10, 0), "Boshqa joydan oldi"],
];

export const clients: Client[] = [
  ...myClients.map(([name, product, status, phone, createdAt, note], index) => ({
    id: `client-${index + 1}`, ustaId: ME_ID, name, product, status, phone, createdAt, note, source: "usta_form" as const,
  })),
  ...(
    [
      ["Gulnora", "profnastil", "completed", "usta-1", "usta_form"],
      ["Bahrom", "gibka", "completed", "usta-2", "referral"],
      ["Zafar", "profnastil", "contacted", "usta-3", "usta_form"],
      ["Shahnoza", "stellaj", "completed", "usta-5", "usta_form"],
      ["Ravshan", "rezka", "new", "usta-6", "usta_form"],
      ["Umida", "profnastil", "ordered", "usta-1", "referral"],
    ] as const
  ).map(([name, product, status, ustaId, source], index) => ({
    id: `client-${index + 21}`, ustaId, name, product, status, source, note: "",
    phone: `+99890${(5511200 + index * 9371).toString()}`, createdAt: at(8 + index * 2, 9 + index, 25),
  })),
];

function order(
  number: number, clientName: string, clientPhone: string, ustaId: string, product: ProductKey, amount: number,
  status: OrderStatus, payment: PaymentStatus, rateBps: number, createdAt: string, clientId: string | null = null,
): Order {
  return {
    id: `order-${number}`, number: `IR-${number}`, clientId, clientName, clientPhone, ustaId, product,
    amount, status, payment, rateBps, createdAt,
  };
}

const RATE = { platina: 400, oltin: 300, kumush: 250, bronza: 200 };
const NAMES = ["Gulnora", "Bahrom", "Zafar", "Shahnoza", "Ravshan", "Umida", "Sobir", "Lola", "Hamid", "Feruza"];
const KINDS: ProductKey[] = ["profnastil", "profnastil", "gibka", "stellaj", "rezka"];
const STATES: [OrderStatus, PaymentStatus][] = [
  ["completed", "paid"], ["in_production", "partial"], ["confirmed", "unpaid"], ["completed", "paid"],
  ["draft", "unpaid"], ["in_production", "paid"], ["cancelled", "unpaid"],
];
const others = ustas.filter((usta) => usta.id !== ME_ID);

/** Raqam oshgan sari sana ham yangiroq bo'ladi. Qo'lda yozilganlar takror raqamdan ustun. */
export const orders: Order[] = [
  order(1048, "Aziz", "+998935556677", ME_ID, "profnastil", 32_000_000, "in_production", "partial", 250, at(21, 17, 40), "client-1"),
  order(1046, "Gulnora", "+998905511200", "usta-1", "profnastil", 31_000_000, "completed", "paid", 400, at(21, 16, 17), "client-21"),
  order(1044, "Bahrom", "+998905520571", "usta-2", "gibka", 29_000_000, "completed", "paid", 300, at(19, 14, 51), "client-22"),
  order(1041, "Olim", "+998944443322", ME_ID, "profnastil", 24_000_000, "completed", "paid", 250, at(17, 9, 10), "client-4"),
  order(1039, "Murod", ustas[15].phone, "usta-16", "profnastil", 3_200_000, "completed", "paid", 200, at(16, 9, 59)),
  order(1033, "Kamola", "+998909876543", ME_ID, "profnastil", 19_000_000, "completed", "paid", 250, at(11, 16, 0), "client-5"),
  order(1026, "Dilshod", "+998933214567", ME_ID, "profnastil", 21_000_000, "completed", "paid", 250, at(6, 15, 20), "client-6"),
  order(1019, "Jahongir", "+998998765432", ME_ID, "rezka", 27_000_000, "completed", "paid", 250, at(2, 17, 10), "client-7"),
  ...Array.from({ length: 23 }, (_, index) => {
    const usta = others[(index * 5) % 14];
    const [status, payment] = STATES[index % STATES.length];
    return order(
      1047 - index - Math.floor(index / 6), NAMES[index % NAMES.length], `+99893${(4410000 + index * 12347).toString()}`,
      usta.id, KINDS[index % KINDS.length], (7 + ((index * 13) % 38)) * 1_000_000 + (index % 4) * 250_000,
      status, payment, RATE[usta.level], at(21 - Math.floor(index * 0.85), 17 - (index % 9), (index * 17) % 60),
    );
  }),
].filter((item, index, all) => all.findIndex((other) => other.id === item.id) === index)
  .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

export const approvals: CashbackApproval[] = [
  { id: "approval-1", ustaId: "usta-1", orderNumber: "IR-1046", orderAmount: 31_000_000, coins: 1_240_000, reason: "1 000 000 coin limitidan katta", status: "waiting", createdAt: at(22, 11, 20) },
  { id: "approval-2", ustaId: "usta-2", orderNumber: "IR-1044", orderAmount: 29_000_000, coins: 870_000, reason: "Bir kunlik yig'indi limitdan oshdi", status: "waiting", createdAt: at(21, 11, 5) },
  { id: "approval-3", ustaId: "usta-16", orderNumber: "IR-1039", orderAmount: 3_200_000, coins: 64_000, reason: "Usta va mijoz telefoni bir xil", status: "waiting", createdAt: at(20, 18, 40) },
];

/** 12 oylik savdo, so'm */
export const monthlySales = [
  { month: 0, amount: 312_000_000 }, { month: 1, amount: 348_000_000 }, { month: 2, amount: 455_000_000 },
  { month: 3, amount: 521_000_000 }, { month: 4, amount: 684_000_000 }, { month: 5, amount: 612_000_000 },
  { month: 6, amount: 548_000_000 }, { month: 7, amount: 627_000_000 }, { month: 8, amount: 589_000_000 },
  { month: 9, amount: 742_000_000 }, { month: 10, amount: 668_000_000 }, { month: 11, amount: 705_000_000 },
];
export const salesYear = 2026;
