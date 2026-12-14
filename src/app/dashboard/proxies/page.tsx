import Link from "next/link";
import { ProxyList } from "@/components/ProxyList";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatFcfa } from "@/lib/pricing";
import { toProxyRows } from "@/lib/proxyRows";
import { getSurcharges } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function Proxies() {
  const user = await requireUser("/dashboard/proxies");
  const [proxies, pendingOrders, surcharges] = await Promise.all([
    db.proxy.findMany({ where: { userId: user.id }, orderBy: [{ status: "asc" }, { expiresAt: "asc" }] }),
    db.order.findMany({ where: { userId: user.id, status: "PAID", fulfillment: { not: "DONE" } } }),
    getSurcharges(),
  ]);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Mes proxies</h1>
        <Link href="/dashboard/buy" className="btn-primary">+ Acheter</Link>
      </div>
      {pendingOrders.map((o) => (
        <div key={o.id} className="card border-amber-500/40 text-sm text-amber-200">
          Paiement de {formatFcfa(o.amountFcfa)} reçu — {o.fulfillment === "MANUAL_PENDING" ? "commande préparée par notre équipe, livraison sous 24h." : "livraison en cours. Le support est prévenu en cas de retard."}
        </div>
      ))}
      {proxies.length === 0 ? (
        <div className="card text-center text-slate-400">Aucun proxy pour l&apos;instant. <Link href="/dashboard/buy" className="text-emerald-400">Commander ma première IP →</Link></div>
      ) : (
        <ProxyList proxies={toProxyRows(proxies, surcharges)} />
      )}
    </div>
  );
}
