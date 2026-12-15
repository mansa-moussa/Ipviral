import Link from "next/link";
import { OrderStatus } from "@/components/OrderStatus";
import { Icon, PageTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { countryName } from "@/lib/countries";
import { db } from "@/lib/db";
import { durationLabel, formatFcfa } from "@/lib/pricing";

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
    <div className="space-y-8">
      <PageTitle title="Tableau de bord" action={<Link href="/dashboard/buy" className="btn-primary"><Icon name="plus" size={16} />Acheter des proxies</Link>} />

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat k="IP actives" v={String(active)} href="/dashboard/proxies" />
        <Stat k="Expirent sous 3 jours" v={String(soon)} warn={soon > 0} href="/dashboard/proxies" />
        <Stat k="Total dépensé" v={formatFcfa(spent._sum.amountFcfa ?? 0)} href="/dashboard/orders" />
      </div>

      <section className="card p-0">
        <div className="flex items-center justify-between px-6 py-4">
          <h2 className="font-semibold">Dernières commandes</h2>
          <Link href="/dashboard/orders" className="text-sm font-medium text-brand">Tout voir</Link>
        </div>
        {orders.length === 0 ? (
          <p className="border-t border-slate-100 px-6 py-8 text-center text-sm text-slate-500">
            Aucune commande pour l&apos;instant. <Link href="/dashboard/buy" className="font-medium text-brand">Achetez votre première IP</Link>
          </p>
        ) : (
          <ul>
            {orders.map((o) => (
              <li key={o.id} className="border-t border-slate-100">
                <Link href={`/dashboard/orders/${o.id}`} className="flex items-center justify-between gap-3 px-6 py-4 text-sm hover:bg-slate-50">
                  <span className="flex items-center gap-3">
                    <span className="code-badge">{o.countryCode.slice(0, 2)}</span>
                    {o.type === "RENEW" ? "Prolongation" : `${o.quantity} IP`} · {o.city ?? countryName(o.countryCode)} · {durationLabel(o.durationDays)}
                  </span>
                  <span className="flex shrink-0 items-center gap-4"><span className="hidden sm:inline">{formatFcfa(o.amountFcfa)}</span><OrderStatus o={o} /></span>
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
    <Link href={href} className="card block transition hover:border-slate-300">
      <p className="text-sm text-slate-500">{k}</p>
      <p className={`mt-1 text-3xl font-bold tracking-tight ${warn ? "text-amber-600" : ""}`}>{v}</p>
    </Link>
  );
}
