import Link from "next/link";
import { OrderStatus } from "@/components/OrderStatus";
import { PageTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { countryName } from "@/lib/countries";
import { db } from "@/lib/db";
import { durationLabel, formatFcfa } from "@/lib/pricing";

export const dynamic = "force-dynamic";

export default async function Orders() {
  const user = await requireUser("/dashboard/orders");
  const orders = await db.order.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" } });
  return (
    <div className="space-y-6">
      <PageTitle title="Mes commandes" />
      {orders.length === 0 ? (
        <div className="card text-center text-sm text-slate-500">Aucune commande. <Link href="/dashboard/buy" className="font-medium text-brand">Acheter des proxies</Link></div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="table-clean min-w-[680px]">
            <thead><tr><th>Commande</th><th>Produit</th><th>Localisation</th><th>Durée</th><th>Montant</th><th>Statut</th><th /></tr></thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-slate-50">
                  <td className="font-mono text-xs text-slate-500">#{o.id.slice(-6).toUpperCase()}<br />{o.createdAt.toLocaleDateString("fr-FR")}</td>
                  <td>{o.type === "RENEW" ? "Prolongation" : `${o.quantity} × ISP ${o.cleanIp ? "vierge" : "statique"}`}</td>
                  <td className="whitespace-nowrap">{o.city ? `${o.city}, ` : ""}{countryName(o.countryCode)}</td>
                  <td className="whitespace-nowrap">{durationLabel(o.durationDays)}</td>
                  <td className="whitespace-nowrap">{formatFcfa(o.amountFcfa)}</td>
                  <td><OrderStatus o={o} /></td>
                  <td><Link href={`/dashboard/orders/${o.id}`} className="font-medium text-brand">Détails</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
