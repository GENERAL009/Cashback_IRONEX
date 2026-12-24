"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "./client";
import type { components } from "./schema";
import { useSession } from "./session";

export type ServerApplication = components["schemas"]["ApplicationOut"];
export type ServerLevel = components["schemas"]["LevelOut"];

type Result<T> = { status: "idle" | "loading" | "error" } | { status: "ready"; data: T };

/** Xodim kirgan bo'lsagina so'rov yuboradi */
function useStaffQuery<T>(request: () => Promise<T | undefined>) {
  const { user } = useSession();
  const [result, setResult] = useState<Result<T>>({ status: "idle" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!user) return setResult({ status: "idle" });
    let active = true;
    setResult({ status: "loading" });
    request()
      .then((data) => active && setResult(data === undefined ? { status: "error" } : { status: "ready", data }))
      .catch(() => active && setResult({ status: "error" }));
    return () => {
      active = false;
    };
  }, [user, request, attempt]);

  return { result, retry: useCallback(() => setAttempt((count) => count + 1), []) };
}

const fetchApplications = async () => {
  const { data } = await api.GET("/api/v1/staff/applications", { params: { query: { limit: 100 } } });
  return data?.items;
};
const fetchLevels = async () => (await api.GET("/api/v1/staff/levels")).data;

export const useServerApplications = () => useStaffQuery(fetchApplications);
export const useServerLevels = () => useStaffQuery(fetchLevels);
