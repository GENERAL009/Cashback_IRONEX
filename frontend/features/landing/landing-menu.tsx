"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { IconButton } from "@/components/ui/button";

const LINKS = [
  { href: "/#qanday", title: "Qanday ishlaydi" },
  { href: "/#bosqichlar", title: "Bosqichlar" },
  { href: "/konfigurator", title: "3D konfigurator" },
  { href: "/kirish", title: "Kirish" },
];

export function LandingMenu() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <nav aria-label="Asosiy menyu" className="hidden md:block">
        <ul className="flex gap-7">
          {LINKS.map((link) => (
            <li key={link.href}><Link href={link.href} className="inline-flex min-h-11 items-center font-medium hover:text-gold-light">{link.title}</Link></li>
          ))}
        </ul>
      </nav>
      <div className="md:hidden">
        <IconButton label={open ? "Menyuni yopish" : "Menyu"} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X className="size-6" /> : <Menu className="size-6" />}
        </IconButton>
        {open && (
          <nav aria-label="Asosiy menyu" className="absolute inset-x-4 top-18 z-10 animate-rise rounded-lg border border-line bg-card p-2 shadow-pop">
            <ul>
              {LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} onClick={() => setOpen(false)} className="flex min-h-12 items-center rounded-md px-4 font-medium hover:bg-surface">{link.title}</Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </>
  );
}
