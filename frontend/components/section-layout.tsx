import Link from "next/link";
import type { ReactNode } from "react";
import type { NavItem } from "@/lib/navigation";

type Props = { label: string; navigation: NavItem[]; children: ReactNode };

export function SectionLayout({ label, navigation, children }: Props) {
  return (
    <>
      <nav aria-label={label}>
        <ul>
          {navigation.map((item) => (
            <li key={item.href}>
              <Link href={item.href}>{item.title}</Link>
            </li>
          ))}
        </ul>
      </nav>
      <main>{children}</main>
    </>
  );
}
