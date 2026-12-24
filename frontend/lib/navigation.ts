export type NavItem = { href: string; title: string };

export const ustaNavigation: NavItem[] = [
  { href: "/kabinet", title: "Bosh sahifa" },
  { href: "/kabinet/mijozlar", title: "Mijozlarim" },
  { href: "/kabinet/tarix", title: "Tarix" },
  { href: "/kabinet/sovgalar", title: "Sovg'alar" },
  { href: "/kabinet/ruletka", title: "Ruletka" },
  { href: "/kabinet/promokod", title: "Promokod" },
  { href: "/kabinet/reyting", title: "Reyting" },
  { href: "/kabinet/profil", title: "Profil" },
];

export const staffNavigation: NavItem[] = [
  { href: "/admin", title: "Bosh panel" },
  { href: "/admin/invoice", title: "Invoice" },
  { href: "/admin/ustalar", title: "Ustalar" },
  { href: "/admin/mijozlar", title: "Mijozlar" },
  { href: "/admin/zakazlar", title: "Zakazlar" },
  { href: "/admin/cashback", title: "Cashback tasdiqlari" },
  { href: "/admin/sovgalar", title: "Sovg'a so'rovlari" },
  { href: "/admin/sozlamalar", title: "Sozlamalar" },
  { href: "/admin/reyting", title: "Reyting" },
  { href: "/admin/xodimlar", title: "Xodimlar va audit" },
];
