import type { components, paths } from "./schema";

type Schemas = components["schemas"];

/** Ro'yxat endpointi qabul qiladigan saralash qiymatlari */
export type OrderingOf<P extends keyof paths> = paths[P] extends { get: { parameters: { query?: { ordering?: infer O } } } }
  ? NonNullable<O>
  : never;

export type User = Schemas["MeOut"];
export type LoginCode = Schemas["OtpRequestOut"];
export type SmsStatus = Schemas["SmsStatus"];
export type StaffUser = Schemas["StaffUserOut"];
export type StaffRole = StaffUserIn["role"];
export type StaffUserIn = Schemas["StaffUserIn"];
export type UserStatus = Schemas["UserStatus"];

export type Application = Schemas["ApplicationOut"];
export type ApplicationDetail = Schemas["ApplicationDetailOut"];
export type ApplicationStatus = Schemas["ApplicationStatus"];
export type RejectReason = Schemas["RejectReason"];

export type UstaMe = Schemas["UstaMeOut"];
export type Usta = Schemas["StaffUstaOut"];
export type UstaDetail = Schemas["StaffUstaDetailOut"];
export type Lead = Schemas["LeadOut"];
export type LeadStatus = Schemas["LeadStatus"];

export type Order = Schemas["OrderOut"];
export type OrderDetail = Schemas["OrderDetailOut"];
export type OrderStatus = Schemas["OrderStatus"];
export type PaymentStatus = Order["payment_status"];
export type PaymentMethod = Schemas["PaymentIn"]["method"];
export type Unit = Schemas["Unit"];
export type OrderReturn = Schemas["ReturnOut"];
export type ReturnStatus = Schemas["ReturnStatus"];

export type Level = Schemas["LevelOut"];
export type PublicLevel = Schemas["PublicLevelOut"];
export type Category = Schemas["CategoryOut"];
export type StaffLevel = Schemas["StaffLevelOut"];
export type CoinGrant = Schemas["CoinGrantOut"];
export type CoinEntry = Schemas["CoinEntryOut"];
export type CoinKind = Schemas["CoinKind"];

export type ShopGift = Schemas["ShopGiftOut"];
export type StaffGift = Schemas["StaffGiftOut"];
export type Media = Schemas["MediaOut"];
export type Claim = Schemas["UstaClaimOut"];
export type StaffClaim = Schemas["StaffClaimOut"];
export type ClaimStatus = Schemas["ClaimStatus"];
export type ClaimSource = Schemas["ClaimSource"];

/** Sxemada standart qiymatli maydonlar ixtiyoriy ko'rinadi, javobda esa ular doim bor */
export type Promocode = Required<Schemas["PromocodeOut"]>;
export type PromoType = Schemas["PromoType"];
export type RedeemResult = Schemas["RedeemOut"];

export type PrizeType = Schemas["PrizeType"];
export type Wheel = Schemas["WheelOut"];
export type WheelSegment = Schemas["SegmentOut"];
export type Campaign = Schemas["CampaignOut"];

export type RankRow = Schemas["RowOut"];
export type StaffLeaderboard = Schemas["StaffLeaderboardOut"];
export type StaffRankRow = Schemas["StaffRankOut"];
export type Dashboard = Schemas["DashboardOut"];
export type Settings = Schemas["SettingsOut"];
/** Ustaga ko'rinadigan bo'limlarning kalitlari */
export type SectionSwitch = Extract<keyof Settings, `${string}_enabled`>;
export type AuditEntry = Schemas["AuditOut"];
