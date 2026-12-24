import type {
  ApplicationStatus, CashbackApproval, ClaimStatus, Client, ClientStatus, GiftClaim, OrderStatus, PaymentStatus,
  ProductKey, PromoType, StaffUser, Usta, Verification,
} from "./types";

export type Tone = "neutral" | "gold" | "success" | "error" | "info";
type Label = { text: string; tone: Tone };

export const PRODUCTS: Record<ProductKey, string> = {
  profnastil: "Profnastil",
  rezka: "Metall rezka",
  gibka: "Metall gibka",
  stellaj: "Stellaj",
};

export const REGIONS = [
  "Toshkent shahri", "Toshkent viloyati", "Andijon", "Buxoro", "Farg'ona", "Jizzax", "Namangan",
  "Navoiy", "Qashqadaryo", "Qoraqalpog'iston", "Samarqand", "Sirdaryo", "Surxondaryo", "Xorazm",
];

export const REJECT_REASONS = ["Usta emas", "Ma'lumot noto'g'ri", "Takroriy ariza", "Aloqa yo'q", "Boshqa"];

export const CLIENT_STATUS: Record<ClientStatus, Label> = {
  new: { text: "Yangi", tone: "neutral" },
  contacted: { text: "Bog'lanildi", tone: "info" },
  ordered: { text: "Zakaz berdi", tone: "gold" },
  completed: { text: "Bajarildi", tone: "success" },
  lost: { text: "Rad etdi", tone: "error" },
};

export const VERIFICATION: Record<Verification, Label> = {
  telegram: { text: "Telegram", tone: "success" },
  phone: { text: "Telefon", tone: "info" },
  mismatch: { text: "Raqam mos emas", tone: "gold" },
};

export const APPLICATION_STATUS: Record<ApplicationStatus, Label> = {
  new: { text: "Yangi", tone: "gold" },
  approved: { text: "Tasdiqlandi", tone: "success" },
  rejected: { text: "Rad etildi", tone: "error" },
};

export const ORDER_STATUS: Record<OrderStatus, Label> = {
  draft: { text: "Qoralama", tone: "neutral" },
  confirmed: { text: "Tasdiqlangan", tone: "info" },
  in_production: { text: "Ishlab chiqarishda", tone: "gold" },
  completed: { text: "Bajarilgan", tone: "success" },
  cancelled: { text: "Bekor qilingan", tone: "error" },
};

export const PAYMENT_STATUS: Record<PaymentStatus, Label> = {
  unpaid: { text: "To'lanmagan", tone: "error" },
  partial: { text: "Qisman", tone: "gold" },
  paid: { text: "To'langan", tone: "success" },
};

export const CLAIM_STATUS: Record<ClaimStatus, Label> = {
  requested: { text: "So'raldi", tone: "neutral" },
  approved: { text: "Tasdiqlandi", tone: "info" },
  ready: { text: "Tayyor", tone: "gold" },
  delivered: { text: "Topshirildi", tone: "success" },
  rejected: { text: "Rad etildi", tone: "error" },
};

export const PROMO_TYPE: Record<PromoType, string> = {
  coin: "Bonus coin",
  rate_boost: "Qo'shimcha foiz",
  spin: "Qo'shimcha spin",
};

export const USTA_STATUS: Record<Usta["status"], Label> = {
  active: { text: "Faol", tone: "success" },
  blocked: { text: "Bloklangan", tone: "error" },
};

export const APPROVAL_STATUS: Record<CashbackApproval["status"], Label> = {
  waiting: { text: "Kutilmoqda", tone: "gold" },
  approved: { text: "Tasdiqlandi", tone: "success" },
  rejected: { text: "Rad etildi", tone: "error" },
};

export const CLIENT_SOURCE: Record<Client["source"], string> = {
  usta_form: "Usta yozdirgan",
  referral: "Referal kod",
  configurator_3d: "3D konfigurator",
};

export const CLAIM_SOURCE: Record<GiftClaim["source"], string> = {
  level: "Bosqich",
  shop: "Coin do'koni",
  roulette: "Ruletka",
};

export const STAFF_ROLE: Record<StaffUser["role"], string> = {
  operator: "Operator",
  admin: "Admin",
};
