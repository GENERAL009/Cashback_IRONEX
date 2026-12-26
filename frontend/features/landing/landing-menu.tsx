"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";

const LINKS = [
  { href: "/#qanday", title: "Qanday ishlaydi" },
  { href: "/#bosqichlar", title: "Bosqichlar" },
  { href: "/konfigurator", title: "3D konfigurator" },
  { href: "/kirish", title: "Kirish" },
];

/** Telefondagi menyu <details>: sahifa skriptlari sekin internetda hali yuklanmagan bo'lsa ham ochiladi */
function MobileMenu() {
  const menu = useRef<HTMLDetailsElement>(null);
  const close = () => menu.current?.removeAttribute("open");

  useEffect(() => {
    const onPointer = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !menu.current?.open) return;
      close();
      menu.current.querySelector("summary")?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    // Menyu React ulanishidan oldin ochilgan bo'lishi mumkin, bu xato emas
    <details ref={menu} suppressHydrationWarning className="group md:hidden">
      <summary aria-label="Menyu" className="grid size-11 list-none place-items-center rounded-md transition-colors hover:bg-surface [&::-webkit-details-marker]:hidden">
        <Menu className="size-6 group-open:hidden" aria-hidden />
        <X className="hidden size-6 group-open:block" aria-hidden />
      </summary>
      <nav aria-label="Asosiy menyu" className="absolute inset-x-4 top-18 z-10 animate-rise rounded-lg border border-line bg-card p-2 shadow-pop">
        <ul>
          {LINKS.map((link) => (
            <li key={link.href}>
              <Link href={link.href} onClick={close} className="flex min-h-12 items-center rounded-md px-4 font-medium hover:bg-surface">{link.title}</Link>
            </li>
          ))}
        </ul>
      </nav>
    </details>
  );
}

export function LandingMenu() {
  return (
    <>
      <nav aria-label="Asosiy menyu" className="hidden md:block">
        <ul className="flex gap-7">
          {LINKS.map((link) => (
            <li key={link.href}><Link href={link.href} className="inline-flex min-h-11 items-center font-medium hover:text-gold-light">{link.title}</Link></li>
          ))}
        </ul>
      </nav>
      <MobileMenu />
    </>
  );
}
