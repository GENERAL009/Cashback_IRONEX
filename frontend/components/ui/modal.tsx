"use client";

import { X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef } from "react";
import { cn } from "@/lib/cn";
import { IconButton } from "./button";

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  children?: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
};

const WIDTH = { sm: "sm:max-w-md", md: "sm:max-w-lg", lg: "sm:max-w-2xl" };

/** Brauzerning <dialog> elementi: fokus oyna ichida qoladi, Escape o'zi ishlaydi. Telefonda pastdan chiqadi. */
export function Modal({ open, onClose, title, children, footer, size = "md" }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    // React oynani sahifadan olib tashlagach, brauzer fokusni o'zi qaytara olmaydi
    const opener = document.activeElement;
    const overflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
      className={cn(
        "m-0 mt-auto max-h-[92dvh] w-full max-w-full rounded-t-lg border border-line bg-card text-ink shadow-pop backdrop:bg-black/80",
        "animate-rise sm:m-auto sm:rounded-lg",
        WIDTH[size],
      )}
    >
      <div className="flex max-h-[92dvh] flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-line py-2 pl-5 pr-2">
          <h2 id={titleId} className="text-h3 font-semibold">{title}</h2>
          <IconButton label="Yopish" onClick={onClose}><X className="size-5" /></IconButton>
        </header>
        <div className="overflow-y-auto p-5">{children}</div>
        {footer && <footer className="flex flex-wrap justify-end gap-3 border-t border-line p-4">{footer}</footer>}
      </div>
    </dialog>
  );
}
