import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { country } from "@/lib/catalog";
import { db } from "@/lib/db";
import { formatFcfa } from "@/lib/pricing";
import { OrderStatus } from "@/components/OrderStatus";

export const dynamic = "force-dynamic";

export default async function Overview() {
  const user = await requireUser("/dashboard");
  const in3d = new Date(Date.now() + 3 * 86400000);
  const [active, soon, spent, orders] = await Promise.all([
    db.proxy.count({ where: { userId: user.id, status: "ACTIVE" } }),
    db.proxy.count({ where: { userId: user.id, status: "ACTIVE", expiresAt: { lte: in3d } } }),
    db.order.aggregate({ where: { userId: user.id, status: "PAID" }, _sum: { amountFcfa: true } }),
    db.order.findMany({ where: { userId: user.id, status: { not: "FAILED" } }, orderBy: { createdAt: "desc" }, take: 5 }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Tableau de bord</h1>
        <Link href="/dashboard/buy" className="btn-primary">+ Acheter des proxies</Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat k="IP actives" v={String(active)} href="/dashboard/proxies" />
        <Stat k="Expirent sous 3 jours" v={String(soon)} warn={soon > 0} href="/dashboard/proxies" />
        <Stat k="Total dépensé" v={formatFcfa(spent._sum.amountFcfa ?? 0)} href="/dashboard/orders" />
      </div>

      <section className="card">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Dernières commandes</h2>
          <Link href="/dashboard/orders" className="text-sm text-emerald-400">Tout voir →</Link>
        </div>
        {orders.length === 0 ? (
          <p className="text-sm text-slate-400">Aucune commande. <Link href="/dashboard/buy" className="text-emerald-400">Achetez votre première IP →</Link></p>
        ) : (
          <ul className="divide-y divide-slate-800">
            {orders.map((o) => (
              <li key={o.id}>
                <Link href={`/dashboard/orders/${o.id}`} className="flex items-center justify-between gap-3 py-3 text-sm hover:text-white">
                  <span>{country(o.countryCode)?.flag} {o.type === "RENEW" ? "Prolongation" : `${o.quantity} IP ISP`} · {o.city ?? country(o.countryCode)?.name} · {o.durationMonths} mois</span>
                  <span className="flex shrink-0 items-center gap-3"><span className="hidden sm:inline">{formatFcfa(o.amountFcfa)}</span><OrderStatus o={o} /></span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({ k, v, href, warn }: { k: string; v: string; href: string; warn?: boolean }) {
  return (
    <Link href={href} className={`card block hover:border-slate-600 ${warn ? "border-amber-500/50" : ""}`}>
      <p className="label">{k}</p><p className={`text-3xl font-bold ${warn ? "text-amber-300" : ""}`}>{v}</p>
    </Link>
  );
}
