import { findLevel, pickSegment, rateFor, totalProbability, validateLevels } from "@/lib/domain/rules";
import type {
  Application, ClaimStatus, Client, Gift, Level, OrderStatus, PaymentStatus, ProductKey, Promocode, RouletteConfig,
  RouletteSegment, StaffUser, Transaction, Usta,
} from "@/lib/domain/types";
import { CLAIM_STATUS, ORDER_STATUS, PAYMENT_STATUS } from "@/lib/domain/labels";
import { DEMO_NOW, type DemoState, ME_ID } from "./data";
import { getState, setState } from "./store";

/** Foydalanuvchiga ko'rsatiladigan xato */
export class ActionError extends Error {}

const LATENCY_MS = 450;
const wait = () => new Promise((resolve) => setTimeout(resolve, LATENCY_MS));
const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function patch<T extends { id: string }>(items: T[], id: string, changes: Partial<T>) {
  return items.map((item) => (item.id === id ? { ...item, ...changes } : item));
}

function find<T extends { id: string }>(items: T[], id: string): T {
  const item = items.find((candidate) => candidate.id === id);
  if (!item) throw new ActionError("Yozuv topilmadi, sahifani yangilang");
  return item;
}

export function findMe(state: DemoState): Usta {
  return state.ustas.find((usta) => usta.id === ME_ID)!;
}

/** Coin harakati: yozuv va balans doim birga o'zgaradi */
function postCoins(state: DemoState, entry: Pick<Transaction, "kind" | "title" | "amount">): Partial<DemoState> {
  const me = findMe(state);
  if (me.balance + entry.amount < 0) throw new ActionError("Coin yetarli emas");
  return {
    ustas: patch(state.ustas, ME_ID, { balance: me.balance + entry.amount }),
    transactions: [{ ...entry, id: newId("tx"), createdAt: DEMO_NOW }, ...state.transactions],
  };
}

/** Xodim amalini jurnalga qo'shadi */
function audit(state: DemoState, action: string, object: string): Pick<DemoState, "audit"> {
  return { audit: [{ id: newId("audit"), actor: "Siz", action, object, createdAt: DEMO_NOW }, ...state.audit] };
}

// --- Ariza ---

export type ApplicationInput = Pick<Application, "firstName" | "lastName" | "phone" | "region" | "experience">;

export async function submitApplication(input: ApplicationInput, verification: Application["verification"]) {
  await wait();
  setState((state) => {
    const others = state.applications.filter((item) => item.phone !== input.phone || item.status !== "new");
    const application: Application = { ...input, verification, id: newId("application"), status: "new", createdAt: DEMO_NOW };
    return { applications: [application, ...others] };
  });
}

export async function reviewApplication(id: string, status: "approved" | "rejected", rejectReason?: string) {
  await wait();
  if (status === "rejected" && !rejectReason) throw new ActionError("Rad etish sababini tanlang");
  setState((state) => {
    const application = find(state.applications, id);
    const name = `${application.firstName} ${application.lastName}`;
    const applications = patch(state.applications, id, { status, rejectReason });
    if (status === "rejected") return { applications, ...audit(state, "Ariza rad etildi", `${name}, ${rejectReason}`) };
    const usta: Usta = {
      id: newId("usta"),
      name,
      phone: application.phone,
      region: application.region,
      experience: application.experience,
      level: state.levels[0].key,
      status: "active",
      balance: 0,
      pending: 0,
      ball: 0,
      monthBall: 0,
      monthOrders: 0,
      previousRank: state.ustas.length + 1,
      registeredAt: DEMO_NOW,
    };
    return { applications, ustas: [...state.ustas, usta], ...audit(state, "Ariza tasdiqlandi", name) };
  });
}

// --- Usta kabineti ---

export type ClientInput = Pick<Client, "name" | "phone" | "product" | "note">;

export async function addClient(input: ClientInput, source: Client["source"] = "usta_form") {
  await wait();
  if (getState().clients.some((client) => client.phone === input.phone)) {
    throw new ActionError("Bu mijoz allaqachon ro'yxatda");
  }
  setState((state) => ({
    clients: [
      { ...input, source, id: newId("client"), ustaId: source === "usta_form" ? ME_ID : null, status: "new", createdAt: DEMO_NOW },
      ...state.clients,
    ],
  }));
}

export async function claimGift(giftId: string, source: "level" | "shop") {
  await wait();
  const claimId = newId("claim");
  setState((state) => {
    const gift = find(state.gifts, giftId);
    if (gift.stock < 1) throw new ActionError("Sovg'a tugagan");
    const alreadyClaimed = state.claims.some(
      (claim) => claim.ustaId === ME_ID && claim.giftId === giftId && claim.source === "level" && claim.status !== "rejected",
    );
    if (source === "level" && alreadyClaimed) throw new ActionError("Bu sovg'a allaqachon so'ralgan");
    const coinSpent = source === "shop" ? (gift.coinPrice ?? 0) : 0;
    return {
      ...(coinSpent > 0 && postCoins(state, { kind: "gift_purchase", title: gift.name, amount: -coinSpent })),
      gifts: patch(state.gifts, giftId, { stock: gift.stock - 1 }),
      claims: [
        { id: claimId, ustaId: ME_ID, giftId, source, coinSpent, status: "requested", code: null, createdAt: DEMO_NOW },
        ...state.claims,
      ],
    };
  });
  return claimId;
}

/** Haqiqiy tizimda natijani server tanlaydi. Namunada birinchi aylantirish doim 25 000 coin. */
export async function spinRoulette() {
  await wait();
  const state = getState();
  const { segments, active } = state.roulette;
  if (!active) throw new ActionError("Ruletka vaqtincha o'chirilgan");
  if (state.spins < 1) throw new ActionError("Spin qolmagan");
  const sample = state.spinsUsed === 0 ? segments.find((segment) => segment.value === 25_000) : undefined;
  const segment = sample ?? pickSegment(segments);
  setState((current) => ({
    spins: current.spins - 1 + (segment.prize === "spin" ? 1 : 0),
    spinsUsed: current.spinsUsed + 1,
    roulette: {
      ...current.roulette,
      segments: patch(segments, segment.id, { remaining: segment.remaining === null ? null : segment.remaining - 1 }),
    },
  }));
  return segment;
}

/** G'ildirak to'xtagach chaqiriladi, balans natijadan oldin o'zgarib qolmasin */
export function creditSpin(segment: RouletteSegment) {
  if (segment.prize === "coin") {
    setState((state) => postCoins(state, { kind: "roulette", title: "Ruletka yutug'i", amount: segment.value }));
  }
}

export async function redeemPromo(rawCode: string) {
  await wait();
  const code = rawCode.trim().toUpperCase();
  const state = getState();
  const promo = state.promocodes.find((item) => item.code === code);
  if (!promo || !promo.active || promo.expiresAt < DEMO_NOW) throw new ActionError("Kod yaroqsiz");
  if (promo.used >= promo.maxTotal || state.redeemedPromos.includes(code)) {
    throw new ActionError("Bu promokod ishlatib bo'lingan");
  }
  setState((current) => ({
    ...(promo.type === "coin" && postCoins(current, { kind: "promo", title: `Promokod ${code}`, amount: promo.value })),
    ...(promo.type === "spin" && { spins: current.spins + promo.value }),
    promocodes: patch(current.promocodes, promo.id, { used: promo.used + 1 }),
    redeemedPromos: [...current.redeemedPromos, code],
  }));
  return promo;
}

export async function updateProfile(changes: Pick<Usta, "name" | "region" | "experience">) {
  await wait();
  setState((state) => ({ ustas: patch(state.ustas, ME_ID, changes) }));
}

export function setNotify(changes: Partial<DemoState["notify"]>) {
  setState((state) => ({ notify: { ...state.notify, ...changes } }));
}

export function markNotificationsRead() {
  setState((state) => ({ notifications: state.notifications.map((item) => ({ ...item, read: true })) }));
}

// --- Adminka: ustalar, mijozlar, zakazlar ---

export async function setUstaStatus(id: string, status: Usta["status"]) {
  await wait();
  setState((state) => ({
    ustas: patch(state.ustas, id, { status }),
    ...audit(state, status === "blocked" ? "Usta bloklandi" : "Usta faollashtirildi", find(state.ustas, id).name),
  }));
}

export async function setClientStatus(id: string, status: Client["status"]) {
  await wait();
  setState((state) => ({ clients: patch(state.clients, id, { status }) }));
}

export type OrderInput = { ustaId: string; clientName: string; clientPhone: string; product: ProductKey; amount: number };

export async function createOrder(input: OrderInput) {
  await wait();
  setState((state) => {
    const usta = find(state.ustas, input.ustaId);
    const number = Math.max(...state.orders.map((order) => Number(order.number.slice(3)))) + 1;
    const client = state.clients.find((item) => item.phone === input.clientPhone);
    return {
      orders: [
        {
          ...input,
          id: `order-${number}`,
          number: `IR-${number}`,
          clientId: client?.id ?? null,
          status: "draft",
          payment: "unpaid",
          rateBps: rateFor(findLevel(state.levels, usta.level), input.product),
          createdAt: DEMO_NOW,
        },
        ...state.orders,
      ],
      ...audit(state, "Zakaz yaratildi", `IR-${number}, ${input.clientName}`),
    };
  });
}

export async function setOrderStatus(id: string, status: OrderStatus) {
  await wait();
  setState((state) => {
    const order = find(state.orders, id);
    const clientStatus = status === "completed" ? "completed" : status === "cancelled" ? "lost" : "ordered";
    return {
      orders: patch(state.orders, id, { status }),
      clients: order.clientId ? patch(state.clients, order.clientId, { status: clientStatus }) : state.clients,
      ...audit(state, "Zakaz holati o'zgardi", `${order.number}, ${ORDER_STATUS[status].text}`),
    };
  });
}

export async function setOrderPayment(id: string, payment: PaymentStatus) {
  await wait();
  setState((state) => ({
    orders: patch(state.orders, id, { payment }),
    ...audit(state, "To'lov holati o'zgardi", `${find(state.orders, id).number}, ${PAYMENT_STATUS[payment].text}`),
  }));
}

export async function reviewCashback(id: string, status: "approved" | "rejected") {
  await wait();
  setState((state) => ({
    approvals: patch(state.approvals, id, { status }),
    ...audit(state, status === "approved" ? "Cashback tasdiqlandi" : "Cashback rad etildi", find(state.approvals, id).orderNumber),
  }));
}

// --- Adminka: sovg'alar ---

export async function setClaimStatus(id: string, status: ClaimStatus) {
  await wait();
  setState((state) => {
    const claim = find(state.claims, id);
    const gift = state.gifts.find((item) => item.id === claim.giftId);
    const code = status === "ready" ? String(Math.floor(100_000 + Math.random() * 900_000)) : claim.code;
    const rejected = status === "rejected";
    return {
      // Rad etilsa, coin va ombordagi dona qaytadi
      ...(rejected && claim.ustaId === ME_ID && claim.coinSpent > 0 &&
        postCoins(state, { kind: "gift_refund", title: gift?.name ?? "Sovg'a", amount: claim.coinSpent })),
      ...(rejected && gift && { gifts: patch(state.gifts, gift.id, { stock: gift.stock + 1 }) }),
      claims: patch(state.claims, id, { status, code }),
      ...audit(state, `Sovg'a: ${CLAIM_STATUS[status].text.toLowerCase()}`, `${find(state.ustas, claim.ustaId).name}, ${gift?.name ?? "sovg'a"}`),
    };
  });
}

export async function deliverClaim(id: string, code: string) {
  await wait();
  if (find(getState().claims, id).code !== code) throw new ActionError("Kod mos kelmadi");
  await setClaimStatus(id, "delivered");
}

export type GiftInput = Omit<Gift, "id"> & { id?: string };

export async function saveGift({ id, ...values }: GiftInput) {
  await wait();
  setState((state) => ({
    gifts: id ? patch(state.gifts, id, values) : [...state.gifts, { ...values, id: newId("gift") }],
    ...audit(state, id ? "Sovg'a o'zgartirildi" : "Sovg'a qo'shildi", values.name),
  }));
}

export async function deleteGift(id: string) {
  await wait();
  const isOpen = (status: ClaimStatus) => status !== "delivered" && status !== "rejected";
  if (getState().claims.some((claim) => claim.giftId === id && isOpen(claim.status))) {
    throw new ActionError("Bu sovg'a bo'yicha ochiq so'rov bor. Avval so'rovni yakunlang");
  }
  setState((state) => ({
    gifts: state.gifts.filter((gift) => gift.id !== id),
    levels: state.levels.map((level) => (level.giftId === id ? { ...level, giftId: null } : level)),
    ...audit(state, "Sovg'a o'chirildi", find(state.gifts, id).name),
  }));
}

// --- Adminka: sozlamalar ---

export async function saveLevels(levels: Level[]) {
  await wait();
  const error = validateLevels(levels);
  if (error) throw new ActionError(error);
  setState((state) => ({ levels, ...audit(state, "Bosqichlar o'zgartirildi", "Foiz va bosqichlar") }));
}

export async function saveRoulette(roulette: RouletteConfig) {
  await wait();
  if (totalProbability(roulette) !== 100) throw new ActionError("Ehtimollar yig'indisi 100% bo'lsin");
  if (!roulette.segments.some((segment) => segment.remaining === null && segment.probability > 0)) {
    throw new ActionError("Kamida bitta cheksiz sovrin bo'lsin");
  }
  setState((state) => ({ roulette, ...audit(state, "Ruletka sozlandi", roulette.active ? "Faol" : "O'chirilgan") }));
}

export type PromoInput = Omit<Promocode, "id" | "used"> & { id?: string };

export async function savePromocode({ id, ...values }: PromoInput) {
  await wait();
  const { promocodes } = getState();
  if (promocodes.some((item) => item.code === values.code && item.id !== id)) {
    throw new ActionError("Bunday kod allaqachon bor");
  }
  const current = promocodes.find((item) => item.id === id);
  if (current && values.maxTotal < current.used) {
    throw new ActionError(`Limit ishlatilgan sondan (${current.used}) kam bo'lmasin`);
  }
  setState((state) => ({
    promocodes: current
      ? patch(state.promocodes, current.id, values)
      : [{ ...values, id: newId("promo"), used: 0 }, ...state.promocodes],
    ...audit(state, current ? "Promokod o'zgartirildi" : "Promokod yaratildi", values.code),
  }));
}

// --- Adminka: xodimlar ---

export async function addStaff(input: Pick<StaffUser, "name" | "phone" | "role">) {
  await wait();
  if (getState().staff.some((user) => user.phone === input.phone)) throw new ActionError("Bu telefon bilan xodim bor");
  setState((state) => ({
    staff: [...state.staff, { ...input, id: newId("staff"), status: "active" }],
    ...audit(state, "Xodim qo'shildi", input.name),
  }));
}

export async function setStaffStatus(id: string, status: StaffUser["status"]) {
  await wait();
  setState((state) => ({
    staff: patch(state.staff, id, { status }),
    ...audit(state, status === "blocked" ? "Xodim bloklandi" : "Xodim faollashtirildi", find(state.staff, id).name),
  }));
}
