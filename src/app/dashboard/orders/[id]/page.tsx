import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderStatus } from "@/components/OrderStatus";
import { ProxyList } from "@/components/ProxyList";
import { requireUser } from "@/lib/auth";
import { country } from "@/lib/catalog";
import { db } from "@/lib/db";
import { formatFcfa } from "@/lib/pricing";
import { toProxyRows } from "@/lib/proxyRows";
import { getSurcharges } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/dashboard/orders/${id}`);
  const order = await db.order.findFirst({ where: { id, userId: user.id }, include: { proxies: { orderBy: { purchasedAt: "asc" } }, targetProxy: true } });
  if (!order) notFound();
  const surcharges = await getSurcharges();
  const c = country(order.countryCode);
  const proxies = order.type === "RENEW" ? (order.targetProxy ? [order.targetProxy] : []) : order.proxies;

  return (
    <div className="space-y-6">
      <Link href="/dashboard/orders" className="text-sm text-slate-400">← Mes commandes</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Commande #{order.id.slice(-6).toUpperCase()}</h1>
        <OrderStatus o={order} />
      </div>
      <div className="card grid gap-4 text-sm sm:grid-cols-4">
        <Info k="Produit" v={order.type === "RENEW" ? "Prolongation d'IP" : `${order.quantity} × proxy ISP${order.cleanIp ? " vierge" : ""}`} />
        <Info k="Localisation" v={`${c?.flag ?? ""} ${order.city ? `${order.city}, ` : ""}${c?.name ?? order.countryCode}`} />
        <Info k="Durée" v={`${order.durationMonths} mois`} />
        <Info k="Montant" v={formatFcfa(order.amountFcfa)} />
        <Info k="Date" v={order.createdAt.toLocaleString("fr-FR")} />
        <Info k="Protocoles" v="HTTP & SOCKS5" />
        <Info k="Bande passante" v="Illimitée" />
        <Info k="Paiement" v={order.status === "PAID" ? `Payé le ${order.paidAt?.toLocaleDateString("fr-FR")}` : order.status === "PENDING" ? "En attente" : "Échoué"} />
      </div>
      {order.status === "PAID" && order.fulfillment !== "DONE" && (
        <div className="card border-amber-500/40 text-sm text-amber-200">
          {order.fulfillment === "MANUAL_PENDING" ? "Commande préparée par notre équipe : livraison sous 24h, par email et ici." : "Livraison en cours. Si elle tarde, le support est déjà prévenu."}
        </div>
      )}
      {proxies.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold">Proxies de la commande</h2>
          <ProxyList proxies={toProxyRows(proxies, surcharges)} />
        </section>
      )}
    </div>
  );
}

function Info({ k, v }: { k: string; v: string }) {
  return <div><p className="label">{k}</p><p>{v}</p></div>;
}
