"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./ui";

type NavItem = { href: string; label: string; icon: "grid" | "plus" | "list" | "server" | "refresh" | "shield" | "globe" | "alert" };
const CLIENT_NAV: NavItem[] = [
  { href: "/dashboard", label: "Tableau de bord", icon: "grid" },
  { href: "/dashboard/buy", label: "Acheter", icon: "plus" },
  { href: "/dashboard/orders", label: "Mes commandes", icon: "list" },
  { href: "/dashboard/proxies", label: "Mes proxies", icon: "server" },
];

/** Espace client : menu latéral sur ordinateur, onglets défilants sur mobile. */
export function AppShell({ email, children, nav = CLIENT_NAV, title }: { email: string; children: React.ReactNode; nav?: NavItem[]; title?: string }) {
  const path = usePathname();
  const active = (href: string) => !href.startsWith("#") && (href === "/dashboard" ? path === href : path.startsWith(href));
  return (
    <div className="mx-auto flex max-w-7xl flex-col md:flex-row">
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 px-4 py-6 md:block">
        <nav className="sticky top-24 space-y-1">
          {title && <p className="px-3 pb-2 text-xs font-semibold tracking-wide text-slate-400 uppercase">{title}</p>}
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className={`flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm font-medium ${active(n.href) ? "bg-brand-50 text-brand" : "text-slate-600 hover:bg-slate-50 hover:text-ink"}`}>
              <Icon name={n.icon} size={18} />{n.label}
            </Link>
          ))}
          <p className="truncate px-3 pt-6 text-xs text-slate-400" title={email}>{email}</p>
        </nav>
      </aside>
      <nav className="sticky top-16 z-10 flex gap-1 overflow-x-auto border-b border-slate-200 bg-white px-3 py-2 md:hidden">
        {nav.map((n) => (
          <Link key={n.href} href={n.href} className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium ${active(n.href) ? "bg-brand-50 text-brand" : "text-slate-500"}`}>{n.label}</Link>
        ))}
      </nav>
      <div className="min-w-0 flex-1 px-5 py-8 md:px-10">{children}</div>
    </div>
  );
}
