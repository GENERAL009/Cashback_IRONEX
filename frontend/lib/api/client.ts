import createClient, { type Middleware } from "openapi-fetch";
import type { paths } from "./schema";

const isServer = typeof window === "undefined";

function readCookie(name: string) {
  return document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

/** Django o'zgartiruvchi so'rovlarda shu sarlavhani talab qiladi. Cookie ni GET /auth/csrf o'rnatadi. */
const csrf: Middleware = {
  onRequest({ request }) {
    const token = isServer || request.method === "GET" ? undefined : readCookie("csrftoken");
    if (token) request.headers.set("X-CSRFToken", token);
    return request;
  },
};

/** Tiplar backenddan olinadi: `npm run api:types`. */
export const api = createClient<paths>({
  baseUrl: isServer ? process.env.API_INTERNAL_URL : window.location.origin,
});
api.use(csrf);
