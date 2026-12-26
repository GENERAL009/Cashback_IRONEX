import createFetchClient, { type Middleware } from "openapi-fetch";
import type { paths } from "./schema";

const isServer = typeof window === "undefined";

/** Server yoki tarmoq xatosi. `message` foydalanuvchiga ko'rsatiladi, `code` ga dastur qaraydi (docs 6.1). */
export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly attemptsLeft?: number, readonly retryAfter?: number) {
    super(message);
  }
}

export const hasStatus = (error: unknown, ...statuses: number[]) => error instanceof ApiError && statuses.includes(error.status);

/** Kirilmagan yoki sessiya tugagan. Noto'g'ri parol ham 401, lekin uning kodi boshqa. */
export const isSignedOut = (error: unknown) => error instanceof ApiError && error.code === "unauthenticated";

function readCookie(name: string) {
  return document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

/** Django o'zgartiruvchi so'rovlarda shu sarlavhani talab qiladi. Cookie bo'lmasa, avval so'rab olinadi. */
const csrf: Middleware = {
  async onRequest({ request }) {
    if (isServer || request.method === "GET") return undefined;
    if (!readCookie("csrftoken")) await fetch("/api/v1/auth/csrf");
    request.headers.set("X-CSRFToken", readCookie("csrftoken") ?? "");
    return request;
  },
};

const errors: Middleware = {
  async onResponse({ response }) {
    if (response.ok) return undefined;
    const body = await response.clone().json().catch(() => null);
    throw new ApiError(
      response.status,
      body?.error?.code ?? "server_error",
      body?.error?.message ?? "Serverda xato. Birozdan keyin qayta urinib ko'ring",
      body?.error?.attempts_left,
      body?.error?.retry_after,
    );
  },
  onError: () => new ApiError(0, "network", "Serverga ulanib bo'lmadi. Internetni tekshiring"),
};

/** Tiplar backenddan olinadi: `npm run api:types`. */
export const api = createFetchClient<paths>({
  baseUrl: isServer ? process.env.API_INTERNAL_URL : window.location.origin,
});
api.use(errors, csrf);

/** Xato bo'lsa, `errors` allaqachon ApiError ko'targan: bu yergacha faqat javob yetib keladi */
export async function unwrap<T>(request: Promise<{ data?: T }>) {
  return (await request).data as T;
}
