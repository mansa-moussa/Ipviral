import Link from "next/link";
import { OrderStatus } from "@/components/OrderStatus";
import { Flag, Icon } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog-server";
import { countryName } from "@/lib/countries";
import { db } from "@/lib/db";
import { durationLabel, formatFcfa } from "@/lib/pricing";

export const dynamic = "force-dynamic";
const DAY = 86_400_000;

export default async function Overview() {
  const user = await requireUser("/dashboard");
  const in7d = new Date(Date.now() + 7 * DAY);
  const [active, renew, spent, orders, cat] = await Promise.all([
    db.proxy.count({ where: { userId: user.id, status: "ACTIVE" } }),
    db.proxy.findMany({ where: { userId: user.id, status: "ACTIVE", expiresAt: { lte: in7d } }, orderBy: { expiresAt: "asc" }, take: 5 }),
    db.order.aggregate({ where: { userId: user.id, status: "PAID" }, _sum: { amountFcfa: true }, _count: true }),
    db.order.findMany({ where: { userId: user.id, status: { not: "FAILED" } }, orderBy: { createdAt: "desc" }, take: 5 }),
    getCatalog(),
  ]);
  const inStock = cat.countries.filter((c) => c.inStock);
  const daysLeft = (d: Date) => Math.max(0, Math.ceil((d.getTime() - Date.now()) / DAY));

  return (
    <div className="space-y-6">
      <section className="card flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand"><Icon name="server" size={24} /></span>
          <div>
            <h1 className="text-xl font-bold tracking-tight">Proxies ISP statiques</h1>
            <p className="text-sm text-slate-500">IP résidentielle fixe · HTTP et SOCKS5 · bande passante illimitée</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/dashboard/guide" className="btn-ghost">Guide de démarrage</Link>
          <Link href="/dashboard/buy" className="btn-primary"><Icon name="plus" size={16} />Nouvelle commande</Link>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat k="IP actives" v={String(active)} href="/dashboard/proxies" />
        <Stat k="À renouveler sous 7 jours" v={String(renew.length)} warn={renew.length > 0} href="/dashboard/proxies" />
        <Stat k={`Dépensé · ${spent._count} commande${spent._count > 1 ? "s" : ""}`} v={formatFcfa(spent._sum.amountFcfa ?? 0)} href="/dashboard/orders" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-0">
          <Head title="À renouveler" href="/dashboard/proxies" link="Mes proxies" />
          {renew.length === 0 ? (
            <Empty>{active ? "Aucune IP n'expire dans les 7 prochains jours." : "Vous n'avez pas encore d'IP active."}</Empty>
          ) : (
            <ul>
              {renew.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 border-t border-slate-100 px-6 py-3.5 text-sm">
                  <span className="flex min-w-0 items-center gap-3">
                    <Flag code={p.countryCode} />
                    <span className="min-w-0"><span className="block truncate font-mono text-[13px]">{p.ipAddress}</span><span className="text-xs text-slate-500">{p.city ? `${p.city}, ` : ""}{countryName(p.countryCode)}</span></span>
                  </span>
                  <span className="flex shrink-0 items-center gap-3">
                    <span className={`text-xs font-semibold ${daysLeft(p.expiresAt) <= 3 ? "text-amber-700" : "text-slate-500"}`}>{daysLeft(p.expiresAt)} j</span>
                    <Link href={`/dashboard/proxies#${p.id}`} className="btn-ghost btn-sm">Prolonger</Link>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-0">
          <Head title="Dernières commandes" href="/dashboard/orders" link="Tout voir" />
          {orders.length === 0 ? (
            <Empty>Aucune commande pour l&apos;instant. <Link href="/dashboard/buy" className="font-medium text-brand">Achetez votre première IP</Link></Empty>
          ) : (
            <ul>
              {orders.map((o) => (
                <li key={o.id} className="border-t border-slate-100">
                  <Link href={`/dashboard/orders/${o.id}`} className="flex items-center justify-between gap-3 px-6 py-3.5 text-sm hover:bg-slate-50">
                    <span className="flex min-w-0 items-center gap-3">
                      <Flag code={o.countryCode} />
                      <span className="truncate">{o.type === "RENEW" ? "Prolongation" : `${o.quantity} IP`} · {o.city ?? countryName(o.countryCode)} · {durationLabel(o.durationDays)}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-3"><span className="hidden sm:inline">{formatFcfa(o.amountFcfa)}</span><OrderStatus o={o} /></span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card p-0">
        <Head title="Configurer votre proxy" href="/dashboard/guide" link="Guide complet" />
        <div className="grid gap-px border-t border-slate-100 bg-slate-100 sm:grid-cols-3">
          {[
            ["Sur iPhone", "Super Proxy ou Shadowrocket, pour TikTok.", "/dashboard/guide#iphone"],
            ["Sur PC", "AdsPower, GoLogin, Multilogin ou Dolphin Anty, pour YouTube.", "/dashboard/guide#pc"],
            ["Bonnes pratiques", "Une IP par compte, langue et fuseau du pays de l'IP.", "/dashboard/guide#conseils"],
          ].map(([t, d, h]) => (
            <Link key={t} href={h} className="bg-white px-6 py-5 transition hover:bg-slate-50">
              <p className="font-semibold">{t}</p>
              <p className="mt-1 text-sm text-slate-500">{d}</p>
            </Link>
          ))}
        </div>
      </section>

      <details className="card group p-0">
        <summary className="flex cursor-pointer list-none items-center justify-between px-6 py-4">
          <span className="font-semibold">Pays disponibles en ce moment <span className="font-normal text-slate-500">({inStock.length} sur {cat.countries.length})</span></span>
          <span className="text-slate-400 transition-transform group-open:rotate-45"><Icon name="plus" size={18} /></span>
        </summary>
        <div className="grid grid-cols-2 gap-2 border-t border-slate-100 p-4 sm:grid-cols-3 lg:grid-cols-4">
          {inStock.map((c) => (
            <Link key={c.code} href={`/dashboard/buy?country=${c.code}`} className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm hover:bg-slate-50">
              <Flag code={c.code} size="sm" />{c.name}<span className="ml-auto text-xs text-slate-400">{c.cities.filter((x) => x.inStock).length || ""}</span>
            </Link>
          ))}
        </div>
      </details>
    </div>
  );
}

function Head({ title, href, link }: { title: string; href: string; link: string }) {
  return (
    <div className="flex items-center justify-between px-6 py-4">
      <h2 className="font-semibold">{title}</h2>
      <Link href={href} className="text-sm font-medium text-brand">{link}</Link>
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="border-t border-slate-100 px-6 py-8 text-center text-sm text-slate-500">{children}</p>;
}

function Stat({ k, v, href, warn }: { k: string; v: string; href: string; warn?: boolean }) {
  return (
    <Link href={href} className="card block transition hover:border-slate-300">
      <p className="text-sm text-slate-500">{k}</p>
      <p className={`mt-1 text-3xl font-bold tracking-tight ${warn ? "text-amber-600" : ""}`}>{v}</p>
    </Link>
  );
}
