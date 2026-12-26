import { $api } from "@/lib/api/query";

const ALL = 500;

/** Tanlov va filtr variantlari */
export const toOptions = (items: { id: string; name: string }[]) => items.map(({ id, name }) => ({ value: id, label: name }));

/** Umumiy qoidalar va ustaga ko'rinadigan bo'limlar */
export const useSettings = () => $api.useQuery("get", "/api/v1/staff/settings");

export const useLevels = () => $api.useQuery("get", "/api/v1/staff/levels");

export function useCategories() {
  const { data } = $api.useQuery("get", "/api/v1/staff/categories");
  return data ?? [];
}

export function useGifts() {
  const { data } = $api.useQuery("get", "/api/v1/staff/gifts", { params: { query: { limit: ALL } } });
  return data?.items ?? [];
}
