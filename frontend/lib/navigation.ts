import {
  BadgePercent, ClipboardList, FileText, Gift, House, LayoutDashboard, LifeBuoy, type LucideIcon, SlidersHorizontal,
  Ticket, Trophy, UserRound, Users, UsersRound, Wrench,
} from "lucide-react";

export type NavItem = { href: string; title: string; icon: LucideIcon; adminOnly?: boolean };

export const ustaNavigation: NavItem[] = [
  { href: "/kabinet", title: "Asosiy", icon: House },
  { href: "/kabinet/mijozlar", title: "Mijozlar", icon: UsersRound },
  { href: "/kabinet/sovgalar", title: "Sovg'alar", icon: Gift },
  { href: "/kabinet/reyting", title: "Reyting", icon: Trophy },
  { href: "/kabinet/profil", title: "Profil", icon: UserRound },
];

export const staffNavigation: NavItem[] = [
  { href: "/admin", title: "Bosh panel", icon: LayoutDashboard },
  { href: "/admin/invoice", title: "Invoice", icon: FileText },
  { href: "/admin/ustalar", title: "Ustalar", icon: Wrench },
  { href: "/admin/mijozlar", title: "Mijozlar", icon: UsersRound },
  { href: "/admin/zakazlar", title: "Zakazlar", icon: ClipboardList },
  { href: "/admin/cashback", title: "Cashback", icon: BadgePercent },
  { href: "/admin/sovgalar", title: "Sovg'alar", icon: Gift },
  { href: "/admin/reyting", title: "Reyting", icon: Trophy },
  { href: "/admin/promokodlar", title: "Promo kodlar", icon: Ticket },
  { href: "/admin/ruletka", title: "Ruletka", icon: LifeBuoy },
  { href: "/admin/sozlamalar", title: "Sozlamalar", icon: SlidersHorizontal },
  { href: "/admin/xodimlar", title: "Xodimlar", icon: Users, adminOnly: true },
];

/** "/kabinet" faqat o'zida, qolganlari ichki sahifalarda ham faol */
export function isActive(href: string, pathname: string) {
  const isRoot = href.split("/").length === 2;
  return isRoot ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}
