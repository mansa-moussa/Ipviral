import Link from "next/link";
import { OrderStatus } from "@/components/OrderStatus";
import { requireUser } from "@/lib/auth";
import { country } from "@/lib/catalog";
import { db } from "@/lib/db";
import { formatFcfa } from "@/lib/pricing";

export const dynamic = "force-dynamic";

export default async function Orders() {
  const user = await requireUser("/dashboard/orders");
  const orders = await db.order.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, include: { _count: { select: { proxies: true } } } });
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Mes commandes</h1>
      {orders.length === 0 ? (
        <div className="card text-center text-slate-400">Aucune commande. <Link href="/dashboard/buy" className="text-emerald-400">Acheter des proxies →</Link></div>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-left text-sm [&_td]:border-t [&_td]:border-slate-800 [&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_th]:py-3">
            <thead className="text-xs uppercase text-slate-500"><tr><th>Commande</th><th>Produit</th><th>Localisation</th><th>Durée</th><th>Montant</th><th>Statut</th><th /></tr></thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-slate-900/60">
                  <td className="font-mono text-xs text-slate-400">#{o.id.slice(-6).toUpperCase()}<br />{o.createdAt.toLocaleDateString("fr-FR")}</td>
                  <td>{o.type === "RENEW" ? "Prolongation" : `${o.quantity} × ISP ${o.cleanIp ? "vierge 💎" : "statique"}`}</td>
                  <td className="whitespace-nowrap">{country(o.countryCode)?.flag} {o.city ?? "Au hasard"}</td>
                  <td>{o.durationMonths} mois</td>
                  <td className="whitespace-nowrap">{formatFcfa(o.amountFcfa)}</td>
                  <td><OrderStatus o={o} /></td>
                  <td><Link href={`/dashboard/orders/${o.id}`} className="text-emerald-400">Détails →</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
