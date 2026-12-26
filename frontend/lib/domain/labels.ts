import type { Option } from "@/components/ui/field";
import type {
  Application, ApplicationStatus, ClaimSource, ClaimStatus, LeadStatus, OrderStatus, PaymentMethod, PaymentStatus, PrizeType,
  PromoType, RejectReason, ReturnStatus, StaffRole, Unit, UserStatus,
} from "@/lib/api/types";
import { isOpenApplication } from "./rules";

export type Tone = "neutral" | "gold" | "success" | "error" | "info";
export type Label = { text: string; tone: Tone };

/** Nomlar ro'yxatidan tanlov yoki filtr variantlarini yasaydi */
export function optionsOf<K extends string>(labels: Record<K, string | Label>): Option<K>[] {
  return (Object.entries(labels) as [K, string | Label][]).map(([value, label]) => ({
    value,
    label: typeof label === "string" ? label : label.text,
  }));
}

export const REGIONS = [
  "Toshkent shahri", "Toshkent viloyati", "Andijon", "Buxoro", "Farg'ona", "Jizzax", "Namangan",
  "Navoiy", "Qashqadaryo", "Qoraqalpog'iston", "Samarqand", "Sirdaryo", "Surxondaryo", "Xorazm",
];
export const REGION_OPTIONS: Option[] = REGIONS.map((region) => ({ value: region, label: region }));

export const LEAD_STATUS: Record<LeadStatus, Label> = {
  new: { text: "Yangi", tone: "neutral" },
  contacted: { text: "Bog'lanildi", tone: "info" },
  ordered: { text: "Zakaz berdi", tone: "gold" },
  completed: { text: "Bajarildi", tone: "success" },
  lost: { text: "Rad etdi", tone: "error" },
};

/** Raqam egasini kod bilan tekshirib bo'lmaydi: operator qo'ng'iroq qilib tasdiqlaydi */
export const PHONE_CHECK = { true: "Raqam tasdiqlangan", false: "Raqam tasdiqlanmagan" };

export function phoneCheckOf(application: Application): Label {
  if (application.phone_confirmed) return { text: "Tasdiqlangan", tone: "success" };
  if (!isOpenApplication(application)) return { text: "Tasdiqlanmagan", tone: "neutral" };
  return application.contact_attempts > 0 ? { text: "Javob bermadi", tone: "error" } : { text: "Qo'ng'iroq kerak", tone: "gold" };
}

export const APPLICATION_STATUS: Record<ApplicationStatus, Label> = {
  new: { text: "Yangi", tone: "gold" },
  in_review: { text: "Ko'rilmoqda", tone: "info" },
  approved: { text: "Tasdiqlandi", tone: "success" },
  rejected: { text: "Rad etildi", tone: "error" },
};

export const REJECT_REASON: Record<RejectReason, string> = {
  not_usta: "Usta emas",
  wrong_data: "Ma'lumot noto'g'ri",
  duplicate: "Takroriy ariza",
  unreachable: "Aloqa yo'q",
  other: "Boshqa",
};

export const ORDER_STATUS: Record<OrderStatus, Label> = {
  draft: { text: "Qoralama", tone: "neutral" },
  confirmed: { text: "Tasdiqlangan", tone: "info" },
  in_production: { text: "Ishlab chiqarishda", tone: "gold" },
  completed: { text: "Bajarilgan", tone: "success" },
  cancelled: { text: "Bekor qilingan", tone: "error" },
  returned: { text: "Qaytarilgan", tone: "error" },
};

export const PAYMENT_STATUS: Record<PaymentStatus, Label> = {
  unpaid: { text: "To'lanmagan", tone: "error" },
  partial: { text: "Qisman", tone: "gold" },
  paid: { text: "To'langan", tone: "success" },
};

export const PAYMENT_METHOD: Record<PaymentMethod, string> = {
  cash: "Naqd",
  card: "Karta",
  transfer: "O'tkazma",
};

export const UNIT: Record<Unit, string> = { m2: "m²", metr: "metr", dona: "dona" };

export const RETURN_STATUS: Record<ReturnStatus, Label> = {
  requested: { text: "Kutilmoqda", tone: "gold" },
  approved: { text: "Tasdiqlandi", tone: "success" },
  rejected: { text: "Rad etildi", tone: "error" },
};

export const CLAIM_STATUS: Record<ClaimStatus, Label> = {
  unlocked: { text: "Ochildi", tone: "gold" },
  requested: { text: "So'raldi", tone: "neutral" },
  approved: { text: "Tasdiqlandi", tone: "info" },
  ready: { text: "Tayyor", tone: "gold" },
  delivered: { text: "Topshirildi", tone: "success" },
  rejected: { text: "Rad etildi", tone: "error" },
  cancelled: { text: "Bekor qilindi", tone: "error" },
};

export const CLAIM_SOURCE: Record<ClaimSource, string> = {
  level: "Bosqich",
  shop: "Coin do'koni",
  roulette: "Ruletka",
};

export const PROMO_TYPE: Record<PromoType, string> = {
  coin: "Bonus coin",
  spin: "Qo'shimcha spin",
};

export const PROMO_AUDIENCE = { all: "Barcha ustalar", new: "Yangi ustalar" };

export const PRIZE_TYPE: Record<PrizeType, string> = { coin: "Coin", spin: "Spin", gift: "Sovg'a" };

export const USER_STATUS: Record<UserStatus, Label> = {
  active: { text: "Faol", tone: "success" },
  blocked: { text: "Bloklangan", tone: "error" },
};

export const STAFF_ROLE: Record<StaffRole, string> = {
  operator: "Operator",
  admin: "Admin",
};
