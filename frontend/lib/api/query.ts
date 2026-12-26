import createQueryClient from "openapi-react-query";
import { api } from "./client";

/** API mijozining TanStack Query dagi ko'rinishi: `$api.useQuery("get", "/api/v1/usta/me")` */
export const $api = createQueryClient(api);

/** Kirgan ustaning balansi, bosqichi va profili */
export const useMe = () => $api.useQuery("get", "/api/v1/usta/me");
