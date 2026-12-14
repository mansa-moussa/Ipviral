"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/dashboard", label: "Tableau de bord", icon: "▦" },
  { href: "/dashboard/buy", label: "Acheter", icon: "＋" },
  { href: "/dashboard/orders", label: "Mes commandes", icon: "☰" },
  { href: "/dashboard/proxies", label: "Mes proxies", icon: "⇄" },
];

/** Espace client : menu latéral sur ordinateur, barre d'onglets défilante sur mobile. */
export function AppShell({ email, children }: { email: string; children: React.ReactNode }) {
  const path = usePathname();
  const active = (href: string) => (href === "/dashboard" ? path === href : path.startsWith(href));
  return (
    <div className="mx-auto flex max-w-7xl flex-col md:flex-row">
      <aside className="hidden w-60 shrink-0 border-r border-slate-800 p-4 md:block">
        <nav className="sticky top-20 space-y-1">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${active(n.href) ? "bg-emerald-500/10 text-emerald-300" : "text-slate-300 hover:bg-slate-900"}`}>
              <span className="w-5 text-center">{n.icon}</span>{n.label}
            </Link>
          ))}
          <p className="truncate px-3 pt-6 text-xs text-slate-500" title={email}>{email}</p>
        </nav>
      </aside>
      <nav className="sticky top-[57px] z-[5] flex gap-1 overflow-x-auto border-b border-slate-800 bg-slate-950/95 px-3 py-2 backdrop-blur md:hidden">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className={`shrink-0 rounded-lg px-3 py-1.5 text-sm ${active(n.href) ? "bg-emerald-500/15 text-emerald-300" : "text-slate-400"}`}>{n.label}</Link>
        ))}
      </nav>
      <div className="min-w-0 flex-1 px-4 py-6 md:px-8">{children}</div>
    </div>
  );
}
