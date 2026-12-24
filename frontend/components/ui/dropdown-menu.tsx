"use client";

import { EllipsisVertical, type LucideIcon } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

export type MenuItem = { label: string; icon?: LucideIcon; danger?: boolean; onSelect: () => void };

const MENU_WIDTH = 224;

/** Jadval ichida kesilib qolmasligi uchun menyu ekranga nisbatan joylashadi. */
export function DropdownMenu({ label, items, trigger }: { label: string; items: MenuItem[]; trigger?: ReactNode }) {
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const open = position !== null;

  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector("button")?.focus();
    const close = () => setPosition(null);
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!menu.current?.contains(target) && !button.current?.contains(target)) close();
    };
    document.addEventListener("pointerdown", onPointer);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  function toggle() {
    if (open) return setPosition(null);
    const rect = button.current!.getBoundingClientRect();
    const height = items.length * 44 + 10;
    const below = rect.bottom + height + 8 < window.innerHeight;
    setPosition({
      top: below ? rect.bottom + 4 : rect.top - height - 4,
      left: Math.max(8, Math.min(rect.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8)),
    });
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      event.stopPropagation();
      setPosition(null);
      button.current?.focus();
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const buttons = [...menu.current!.querySelectorAll("button")];
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    buttons[(index + step + buttons.length) % buttons.length].focus();
  }

  return (
    <div className="inline-block" onClick={(event) => event.stopPropagation()}>
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
        className="grid min-h-11 min-w-11 place-items-center rounded-md text-muted transition-colors hover:bg-surface hover:text-ink"
      >
        {trigger ?? <EllipsisVertical className="size-5" />}
      </button>
      {open && (
        <div
          ref={menu}
          role="menu"
          onKeyDown={onKeyDown}
          style={{ ...position, width: MENU_WIDTH }}
          className="fixed z-40 rounded-md border border-line-strong bg-surface p-1 shadow-pop"
        >
          {items.map(({ label: text, icon: Icon, danger, onSelect }) => (
            <button
              key={text}
              type="button"
              role="menuitem"
              onClick={() => {
                setPosition(null);
                button.current?.focus();
                onSelect();
              }}
              className={cn("flex min-h-11 w-full items-center gap-3 rounded-sm px-3 text-left hover:bg-line focus-visible:bg-line", danger && "text-error")}
            >
              {Icon && <Icon className="size-4" aria-hidden />}
              {text}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
