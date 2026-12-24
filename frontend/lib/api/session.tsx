"use client";

/** Xodim sessiyasi: haqiqiy backend (/auth/staff/login, /auth/me, /auth/logout). */
import { createContext, type ReactNode, useContext, useEffect, useState } from "react";
import { api } from "./client";
import type { components } from "./schema";

type User = components["schemas"]["MeOut"];
type SessionValue = {
  user: User | null;
  login: (phone: string, password: string) => Promise<string | null>;
  logout: () => Promise<void>;
};

const SessionContext = createContext<SessionValue | null>(null);

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("SessionProvider topilmadi");
  return value;
}

/** Sessiya cookie si HttpOnly. Bu belgi faqat kirmagan odam uchun ortiqcha so'rov yubormaslikka kerak. */
const HINT_KEY = "ironex.signed-in";

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    if (!localStorage.getItem(HINT_KEY)) return;
    api.GET("/api/v1/auth/me")
      .then(({ data }) => {
        if (data) setUser(data);
        else localStorage.removeItem(HINT_KEY);
      })
      .catch(() => {});
  }, []);

  /** Xato matnini yoki muvaffaqiyatda null qaytaradi */
  async function login(phone: string, password: string) {
    try {
      await api.GET("/api/v1/auth/csrf");
      const { data, response } = await api.POST("/api/v1/auth/staff/login", { body: { phone, password } });
      if (!data) return response.status === 401 ? "Telefon yoki parol noto'g'ri" : "Kirib bo'lmadi. Qayta urinib ko'ring";
      localStorage.setItem(HINT_KEY, "1");
      setUser(data);
      return null;
    } catch {
      return "Serverga ulanib bo'lmadi";
    }
  }

  async function logout() {
    await api.POST("/api/v1/auth/logout").catch(() => {});
    localStorage.removeItem(HINT_KEY);
    setUser(null);
  }

  return <SessionContext value={{ user, login, logout }}>{children}</SessionContext>;
}
