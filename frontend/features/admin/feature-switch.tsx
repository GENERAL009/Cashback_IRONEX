"use client";

import { Eye, EyeOff } from "lucide-react";
import { Toggle } from "@/components/ui/field";
import { QueryView } from "@/components/ui/query-view";
import { SkeletonLoader } from "@/components/ui/states";
import { api } from "@/lib/api/client";
import { useSession } from "@/lib/api/session";
import type { SectionSwitch } from "@/lib/api/types";
import { useAction } from "@/lib/use-action";
import { useSettings } from "./lists";

/** Usta kabinetidagi bo'limni butunlay yashiradi yoki qaytaradi. Adminkadagi sahifaning o'zi ochiq qoladi. */
export function FeatureSwitch({ setting, name, hiddenNote }: { setting: SectionSwitch; name: string; hiddenNote: string }) {
  const { isAdmin } = useSession();
  const { run, pending } = useAction();
  const settings = useSettings();

  const show = (visible: boolean) => run(
    () => api.PATCH("/api/v1/staff/settings", { body: { [setting]: visible } }),
    visible ? `${name} ustalarga ko'rinadi` : `${name} ustalardan yashirildi`,
  );

  return (
    <div className="mb-4 lg:mb-6">
      <QueryView query={settings} skeleton={<SkeletonLoader className="h-20" />}>
        {({ [setting]: visible }) => {
          const Icon = visible ? Eye : EyeOff;
          return (
            <section className="panel flex items-center gap-4 p-4 sm:px-5">
              <Icon className={visible ? "size-5.5 shrink-0 text-gold" : "size-5.5 shrink-0 text-muted"} aria-hidden />
              <div className="min-w-0 flex-1">
                <h2 className="font-semibold">{visible ? "Ustalarga ko'rinadi" : "Ustalardan yashirilgan"}</h2>
                <p className="text-small text-muted">{visible ? "O'chirsangiz, usta kabinetida bu bo'lim butunlay ko'rinmaydi." : hiddenNote}</p>
              </div>
              <Toggle label={`${name} ustalarga ko'rinsin`} hideLabel checked={visible} disabled={!isAdmin || pending} onChange={show} />
            </section>
          );
        }}
      </QueryView>
    </div>
  );
}
