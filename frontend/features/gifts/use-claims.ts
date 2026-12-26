import { $api } from "@/lib/api/query";

const ALL = 100;

/** Ustaning barcha sovg'a so'rovlari, yangisi birinchi. Bitta ustada ular o'nlab bo'ladi, sahifalash kerak emas. */
export function useClaims() {
  const { data } = $api.useQuery("get", "/api/v1/usta/gift-claims", { params: { query: { limit: ALL } } });
  return data?.items ?? [];
}
