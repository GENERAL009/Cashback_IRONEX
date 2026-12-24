"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { isActive, type NavItem } from "@/lib/navigation";

export function BottomNavigation({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Asosiy menyu" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto flex max-w-xl">
        {items.map(({ href, title, icon: Icon }) => {
          const active = isActive(href, pathname);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-h-16 flex-col items-center justify-center gap-1 text-[0.75rem] font-medium transition-colors",
                  active ? "text-gold-light" : "text-muted hover:text-ink",
                )}
              >
                {active && <span className="absolute inset-x-5 top-0 h-0.5 bg-gold" aria-hidden />}
                <Icon className="size-5.5" aria-hidden />
                {title}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
