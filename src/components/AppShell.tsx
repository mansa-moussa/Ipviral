"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./ui";

type NavItem = { href: string; label: string; icon: "grid" | "plus" | "list" | "server" | "refresh" | "shield" | "globe" | "alert" | "clock" | "settings" };
const CLIENT_NAV: NavItem[] = [
  { href: "/dashboard", label: "Accueil", icon: "grid" },
  { href: "/dashboard/proxies", label: "Mes proxies", icon: "server" },
  { href: "/dashboard/orders", label: "Mes commandes", icon: "list" },
  { href: "/dashboard/buy", label: "Acheter", icon: "plus" },
  { href: "/dashboard/guide", label: "Guide de démarrage", icon: "shield" },
  { href: "/dashboard/compte", label: "Paramètres", icon: "settings" },
];

/** Espace client : menu latéral sur ordinateur, onglets défilants sur mobile. */
export function AppShell({ email, children, nav = CLIENT_NAV, title, activeIps }: { email: string; children: React.ReactNode; nav?: NavItem[]; title?: string; activeIps?: number }) {
  const path = usePathname();
  const active = (href: string) => !href.startsWith("#") && (href === "/dashboard" ? path === href : path.startsWith(href));
  return (
    <div className="mx-auto flex max-w-7xl flex-col md:flex-row">
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 px-4 py-6 md:block">
        <nav className="sticky top-24 space-y-1">
          {activeIps !== undefined && (
            <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-xs text-slate-500">IP actives</p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="text-2xl font-bold tracking-tight">{activeIps}</span>
                <Link href="/dashboard/buy" className="btn-primary btn-sm"><Icon name="plus" size={14} />Acheter</Link>
              </div>
            </div>
          )}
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
