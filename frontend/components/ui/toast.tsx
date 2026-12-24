"use client";

import { CircleAlert, CircleCheck, X } from "lucide-react";
import { createContext, type ReactNode, useCallback, useContext, useState } from "react";
import { cn } from "@/lib/cn";

type Tone = "success" | "error";
type Toast = { id: number; text: string; tone: Tone };

const ToastContext = createContext<(text: string, tone?: Tone) => void>(() => {});
export const useToast = () => useContext(ToastContext);

const VISIBLE_MS = 4500;
let nextId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dismiss = useCallback((id: number) => setToasts((all) => all.filter((toast) => toast.id !== id)), []);
  const show = useCallback((text: string, tone: Tone = "success") => {
    const id = nextId++;
    setToasts((all) => [...all.slice(-2), { id, text, tone }]);
    setTimeout(() => dismiss(id), VISIBLE_MS);
  }, [dismiss]);

  return (
    <ToastContext value={show}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-4 top-4 z-50 flex flex-col items-center gap-2 sm:left-auto sm:right-6 sm:top-6 sm:items-end">
        {toasts.map((toast) => {
          const Icon = toast.tone === "error" ? CircleAlert : CircleCheck;
          return (
            <div key={toast.id} className="pointer-events-auto flex w-full max-w-sm animate-rise items-center gap-3 rounded-md border border-line-strong bg-surface py-2 pl-4 pr-2 shadow-pop">
              <Icon className={cn("size-5 shrink-0", toast.tone === "error" ? "text-error" : "text-success")} aria-hidden />
              <p className="flex-1">{toast.text}</p>
              <button type="button" aria-label="Yopish" onClick={() => dismiss(toast.id)} className="grid size-9 place-items-center rounded-sm text-muted hover:text-ink">
                <X className="size-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext>
  );
}
