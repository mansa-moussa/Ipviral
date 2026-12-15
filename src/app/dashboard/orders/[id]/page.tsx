import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderStatus } from "@/components/OrderStatus";
import { ProxyList } from "@/components/ProxyList";
import { Icon, Notice } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog-server";
import { countryName } from "@/lib/countries";
import { db } from "@/lib/db";
import { durationLabel, formatFcfa } from "@/lib/pricing";
import { toProxyRows } from "@/lib/proxyRows";
import { getPrices } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/dashboard/orders/${id}`);
  const order = await db.order.findFirst({ where: { id, userId: user.id }, include: { proxies: { orderBy: { purchasedAt: "asc" } }, targetProxy: true } });
  if (!order) notFound();
  const [prices, cat] = await Promise.all([getPrices(), getCatalog()]);
  const proxies = order.type === "RENEW" ? (order.targetProxy ? [order.targetProxy] : []) : order.proxies;

  return (
    <div className="space-y-6">
      <Link href="/dashboard/orders" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-ink"><Icon name="back" size={16} />Mes commandes</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Commande #{order.id.slice(-6).toUpperCase()}</h1>
        <OrderStatus o={order} />
      </div>
      <div className="card grid gap-5 text-sm sm:grid-cols-4">
        <Info k="Produit" v={order.type === "RENEW" ? "Prolongation d'IP" : `${order.quantity} × proxy ISP${order.cleanIp ? " vierge" : ""}`} />
        <Info k="Localisation" v={`${order.city ? `${order.city}, ` : ""}${countryName(order.countryCode)}`} />
        <Info k="Durée" v={durationLabel(order.durationDays)} />
        <Info k="Montant" v={formatFcfa(order.amountFcfa)} />
        <Info k="Date" v={order.createdAt.toLocaleString("fr-FR")} />
        <Info k="Protocoles" v="HTTP et SOCKS5" />
        <Info k="Bande passante" v="Illimitée" />
        <Info k="Paiement" v={order.status === "PAID" ? `Payé le ${order.paidAt?.toLocaleDateString("fr-FR")}` : order.status === "PENDING" ? "En attente" : "Échoué"} />
      </div>
      {order.status === "PAID" && order.fulfillment !== "DONE" && (
        <Notice tone="warn">
          {order.fulfillment === "MANUAL_PENDING" ? "Commande préparée par notre équipe : livraison sous 24 h, par email et ici." : "Livraison en cours. Si elle tarde, le support est déjà prévenu."}
        </Notice>
      )}
      {proxies.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold">Proxies de la commande</h2>
          <ProxyList proxies={toProxyRows(proxies, prices, cat.plans)} />
        </section>
      )}
    </div>
  );
}

function Info({ k, v }: { k: string; v: string }) {
  return <div><p className="text-slate-500">{k}</p><p className="mt-0.5 font-medium">{v}</p></div>;
}
