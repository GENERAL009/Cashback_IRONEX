export type LevelKey = "bronza" | "kumush" | "oltin" | "platina";
export type ProductKey = "profnastil" | "rezka" | "gibka" | "stellaj";

export type Level = {
  key: LevelKey;
  name: string;
  minBall: number;
  rateBps: number;
  /** Mahsulot turi uchun alohida foiz. null: asosiy foiz ishlaydi */
  productRates: Record<ProductKey, number | null>;
  giftId: string | null;
};

export type Verification = "telegram" | "phone" | "mismatch";
export type ApplicationStatus = "new" | "approved" | "rejected";

export type Application = {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  region: string;
  experience: number;
  verification: Verification;
  telegramPhone?: string;
  status: ApplicationStatus;
  rejectReason?: string;
  createdAt: string;
};

export type Usta = {
  id: string;
  name: string;
  phone: string;
  region: string;
  experience: number;
  level: LevelKey;
  status: "active" | "blocked";
  balance: number;
  pending: number;
  ball: number;
  monthBall: number;
  /** O'tgan hisobotdagi o'rni: o'zgarishni ko'rsatish uchun */
  previousRank: number;
  monthOrders: number;
  registeredAt: string;
};

export type ClientStatus = "new" | "contacted" | "ordered" | "completed" | "lost";

export type Client = {
  id: string;
  ustaId: string | null;
  name: string;
  phone: string;
  product: ProductKey;
  note: string;
  status: ClientStatus;
  source: "usta_form" | "referral" | "configurator_3d";
  createdAt: string;
};

export type OrderStatus = "draft" | "confirmed" | "in_production" | "completed" | "cancelled";
export type PaymentStatus = "unpaid" | "partial" | "paid";

export type Order = {
  id: string;
  number: string;
  clientId: string | null;
  clientName: string;
  clientPhone: string;
  ustaId: string;
  product: ProductKey;
  amount: number;
  status: OrderStatus;
  payment: PaymentStatus;
  /** Zakaz paytidagi foizning nusxasi */
  rateBps: number;
  createdAt: string;
};

export type CashbackApproval = {
  id: string;
  ustaId: string;
  orderNumber: string;
  orderAmount: number;
  coins: number;
  reason: string;
  status: "waiting" | "approved" | "rejected";
  createdAt: string;
};

export type Gift = {
  id: string;
  name: string;
  image: string;
  /** null: do'konda sotilmaydi */
  coinPrice: number | null;
  stock: number;
  active: boolean;
};

export type ClaimStatus = "requested" | "approved" | "ready" | "delivered" | "rejected";

export type GiftClaim = {
  id: string;
  ustaId: string;
  giftId: string;
  source: "level" | "shop" | "roulette";
  coinSpent: number;
  status: ClaimStatus;
  /** Sovg'a tayyor bo'lganda beriladi */
  code: string | null;
  createdAt: string;
};

export type Transaction = {
  id: string;
  kind: "cashback" | "promo" | "roulette" | "gift_purchase" | "gift_refund";
  title: string;
  amount: number;
  createdAt: string;
};

export type PromoType = "coin" | "rate_boost" | "spin";

export type Promocode = {
  id: string;
  code: string;
  type: PromoType;
  /** Coin soni, bazis punkt yoki spin soni: turiga qarab */
  value: number;
  expiresAt: string;
  maxTotal: number;
  used: number;
  active: boolean;
};

export type RouletteSegment = {
  id: string;
  label: string;
  prize: "coin" | "spin" | "gift";
  /** Coin miqdori yoki sovg'a narxi */
  value: number;
  probability: number;
  /** null: cheksiz */
  remaining: number | null;
};

export type RouletteConfig = {
  segments: RouletteSegment[];
  newUstaSpins: number;
  active: boolean;
};

export type AppNotification = {
  id: string;
  title: string;
  text: string;
  createdAt: string;
  read: boolean;
};

export type StaffUser = {
  id: string;
  name: string;
  phone: string;
  role: "operator" | "admin";
  status: "active" | "blocked";
};

export type AuditEntry = {
  id: string;
  actor: string;
  action: string;
  object: string;
  createdAt: string;
};
