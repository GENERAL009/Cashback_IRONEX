"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Tabs } from "@/components/ui/tabs";
import { homeFor, useSession } from "@/lib/api/session";
import { StaffLogin } from "./staff-login";
import { UstaLogin } from "./usta-login";

type Role = "usta" | "staff";

export function Login() {
  const next = useSearchParams().get("next");
  const [role, setRole] = useState<Role>(next?.startsWith("/admin") ? "staff" : "usta");
  const { user } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (user) router.replace(homeFor(user, next));
  }, [user, next, router]);

  return (
    <Tabs fill label="Kim kiryapti" value={role} onChange={setRole} tabs={[{ key: "usta", label: "Usta" }, { key: "staff", label: "Xodim" }]}>
      {role === "usta" ? <UstaLogin /> : <StaffLogin />}
    </Tabs>
  );
}
