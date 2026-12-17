import { OrdersPanel } from "@/components/OrdersPanel";
import { requireUser } from "@/lib/auth";
import { countryName } from "@/lib/countries";
import { db } from "@/lib/db";
import { durationLabel, formatFcfa } from "@/lib/pricing";
import { orderStatus } from "@/components/OrderStatus";

export const dynamic = "force-dynamic";

/** Mes commandes, sur le modèle de « My Orders » d'IPRoyal : recherche, puis une ligne par produit qui se déplie. */
export default async function Orders() {
  const user = await requireUser("/dashboard/orders");
  const [orders, active] = await Promise.all([
    db.order.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: { proxies: { select: { ipAddress: true } }, targetProxy: { select: { ipAddress: true } } },
    }),
    db.proxy.count({ where: { userId: user.id, status: "ACTIVE" } }),
  ]);
  const rows = orders.map((o) => ({
    id: o.id,
    number: o.id.slice(-6).toUpperCase(),
    date: o.createdAt.toLocaleDateString("fr-FR"),
    code: o.countryCode,
    place: `${o.city ? `${o.city}, ` : ""}${countryName(o.countryCode)}`,
    product: o.type === "RENEW" ? "Prolongation" : `${o.quantity} IP${o.cleanIp ? " vierge" : ""}`,
    ips: (o.type === "RENEW" ? [o.targetProxy?.ipAddress] : o.proxies.map((p) => p.ipAddress)).filter((x): x is string => !!x),
    duration: durationLabel(o.durationDays),
    amount: formatFcfa(o.amountFcfa),
    status: orderStatus(o),
  }));
  return (
    <div className="space-y-6">
      <h1 className="page-title">Mes commandes</h1>
      <OrdersPanel rows={rows} active={active} />
    </div>
  );
}
