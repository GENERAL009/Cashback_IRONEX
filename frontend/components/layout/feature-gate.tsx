"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useEffect } from "react";
import { QueryView } from "@/components/ui/query-view";
import { PageSkeleton } from "@/components/ui/states";
import { useMe } from "@/lib/api/query";
import type { UstaMe } from "@/lib/api/types";

/** Admin yashirgan bo'lim: eski havola bilan kirilsa ham, usta kabinet bosh sahifasiga o'tadi */
export function FeatureGate({ feature, children }: { feature: keyof UstaMe["features"]; children: ReactNode }) {
  const me = useMe();
  const router = useRouter();
  const hidden = me.data?.features[feature] === false;

  useEffect(() => {
    if (hidden) router.replace("/kabinet");
  }, [hidden, router]);

  return <QueryView query={me}>{() => (hidden ? <PageSkeleton /> : children)}</QueryView>;
}
