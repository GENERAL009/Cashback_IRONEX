"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { api } from "./client";
import { $api } from "./query";
import type { User } from "./types";

export const SESSION_KEY = $api.queryOptions("get", "/api/v1/auth/me").queryKey;

/** Kim kirgan. Himoyalangan bo'limlarning qobig'i chaqiradi, shuning uchun ichkarida `user` doim bor. */
export function useSession() {
  const query = $api.useQuery("get", "/api/v1/auth/me", undefined, { staleTime: Number.POSITIVE_INFINITY });
  return { user: query.data, isAdmin: query.data?.role === "admin", error: query.error, retry: query.refetch };
}

/** Kirish sahifasi `user` paydo bo'lganini ko'rib, o'zi kabinet yoki adminkaga o'tadi */
export function useSignIn() {
  const queries = useQueryClient();
  return (user: User) => {
    // Bu brauzerdan avval boshqa odam kirgan bo'lishi mumkin: uning ma'lumoti qolmasin
    queries.removeQueries({ type: "inactive" });
    queries.setQueryData(SESSION_KEY, user);
  };
}

export function useSignOut() {
  const { user } = useSession();
  const queries = useQueryClient();
  const router = useRouter();
  return async () => {
    await api.POST("/api/v1/auth/logout");
    router.replace(user && user.role !== "usta" ? "/kirish/xodim" : "/kirish");
    queries.clear();
  };
}

/** Kirgandan keyin ochiladigan sahifa. `next` faqat o'z bo'limi ichida bo'lsa olinadi. */
export function homeFor(user: User, next?: string | null) {
  const home = user.role === "usta" ? "/kabinet" : "/admin";
  return next === home || next?.startsWith(`${home}/`) ? next : home;
}
