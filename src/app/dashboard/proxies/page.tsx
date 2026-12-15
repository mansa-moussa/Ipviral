import Link from "next/link";
import { ProxyList } from "@/components/ProxyList";
import { Icon, Notice, PageTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog-server";
import { db } from "@/lib/db";
import { formatFcfa } from "@/lib/pricing";
import { toProxyRows } from "@/lib/proxyRows";
import { getPrices } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function Proxies() {
  const user = await requireUser("/dashboard/proxies");
  const [proxies, pendingOrders, prices, cat] = await Promise.all([
    db.proxy.findMany({ where: { userId: user.id }, orderBy: [{ status: "asc" }, { expiresAt: "asc" }] }),
    db.order.findMany({ where: { userId: user.id, status: "PAID", fulfillment: { not: "DONE" } } }),
    getPrices(),
    getCatalog(),
  ]);
  return (
    <div className="space-y-6">
      <PageTitle title="Mes proxies" action={<Link href="/dashboard/buy" className="btn-primary"><Icon name="plus" size={16} />Acheter</Link>} />
      {pendingOrders.map((o) => (
        <Notice key={o.id} tone="warn">
          Paiement de {formatFcfa(o.amountFcfa)} reçu : {o.fulfillment === "MANUAL_PENDING" ? "commande préparée par notre équipe, livraison sous 24 h." : "livraison en cours. Le support est prévenu en cas de retard."}
        </Notice>
      ))}
      {proxies.length === 0 ? (
        <div className="card text-center text-sm text-slate-500">Aucun proxy pour l&apos;instant. <Link href="/dashboard/buy" className="font-medium text-brand">Commander ma première IP</Link></div>
      ) : (
        <ProxyList proxies={toProxyRows(proxies, prices, cat.plans)} />
      )}
    </div>
  );
}
