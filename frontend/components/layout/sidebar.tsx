"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/cn";
import { isActive, type NavItem } from "@/lib/navigation";

type Props = {
  label: string;
  items: NavItem[];
  /** Havola yonidagi son, masalan yangi arizalar */
  counts?: Record<string, number>;
  footer?: ReactNode;
  onNavigate?: () => void;
};

export function Sidebar({ label, items, counts = {}, footer, onNavigate }: Props) {
  const pathname = usePathname();
  return (
    <div className="flex h-full flex-col bg-card">
      <Link href="/" onClick={onNavigate} className="flex h-18 shrink-0 items-center px-5" aria-label="IRONEX bosh sahifasi">
        <Logo />
      </Link>
      <nav aria-label={label} className="flex-1 overflow-y-auto px-3 py-2">
        <ul className="space-y-0.5">
          {items.map(({ href, title, icon: Icon }) => {
            const active = isActive(href, pathname);
            return (
              <li key={href}>
                <Link
                  href={href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 items-center gap-3 rounded-md px-3 font-medium transition-colors",
                    active ? "metal-gold" : "text-muted hover:bg-surface hover:text-ink",
                  )}
                >
                  <Icon className="size-4.5 shrink-0" aria-hidden />
                  <span className="flex-1">{title}</span>
                  {counts[href] > 0 && (
                    <span className={cn("num rounded-sm px-1.5 text-small font-bold", active ? "bg-on-gold text-gold-light" : "bg-gold/15 text-gold-light")}>
                      {counts[href]}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {footer && <div className="border-t border-line p-3">{footer}</div>}
    </div>
  );
}
