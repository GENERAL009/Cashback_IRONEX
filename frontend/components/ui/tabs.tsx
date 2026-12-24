"use client";

import { type KeyboardEvent, type ReactNode, useId } from "react";
import { cn } from "@/lib/cn";

type Tab<K extends string> = { key: K; label: string };

/** `fill`: keng ekranda ham bo'limlar butun enni egallaydi */
export function Tabs<K extends string>({ label, tabs, value, onChange, fill, children }: {
  label: string; tabs: Tab<K>[]; value: K; onChange: (key: K) => void; fill?: boolean; children: ReactNode;
}) {
  const id = useId();

  function onKeyDown(event: KeyboardEvent) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const index = tabs.findIndex((tab) => tab.key === value);
    const next = tabs[(index + step + tabs.length) % tabs.length].key;
    onChange(next);
    document.getElementById(`${id}-${next}`)?.focus();
  }

  return (
    <>
      <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className={cn("flex gap-1 rounded-lg border border-line bg-card p-1", !fill && "sm:w-fit")}>
        {tabs.map((tab) => {
          const active = tab.key === value;
          return (
            <button
              key={tab.key}
              id={`${id}-${tab.key}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`${id}-panel`}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(tab.key)}
              className={cn("min-h-11 flex-1 whitespace-nowrap rounded-md px-3 font-semibold transition-colors", !fill && "sm:min-w-32 sm:flex-auto sm:px-5", active ? "metal-gold" : "text-muted hover:bg-surface hover:text-ink")}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${value}`} className="mt-4">{children}</div>
    </>
  );
}
