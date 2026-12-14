import Link from "next/link";
import { ProxyList, type ProxyRow } from "@/components/ProxyList";
import { requireUser } from "@/lib/auth";
import { country } from "@/lib/catalog";
import { db } from "@/lib/db";
import { canReplace, REPLACE_WINDOW_MS } from "@/lib/orders";
import { formatFcfa, quote } from "@/lib/pricing";
import { getSurcharges } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const user = await requireUser();
  const [proxies, pendingOrders, surcharges] = await Promise.all([
    db.proxy.findMany({ where: { userId: user.id }, orderBy: [{ status: "asc" }, { expiresAt: "asc" }] }),
    db.order.findMany({ where: { userId: user.id, status: "PAID", fulfillment: { not: "DONE" } } }),
    getSurcharges(),
  ]);
  const now = new Date();
  const rows: ProxyRow[] = proxies.map((p) => {
    const c = country(p.countryCode);
    return {
      id: p.id, flag: c?.flag ?? "🌐", country: c?.name ?? p.countryCode, ip: p.ipAddress, httpPort: p.httpPort, socksPort: p.socksPort,
      username: p.username, password: p.password, expiresAt: p.expiresAt.toISOString(), status: p.status, isVip: p.isVip,
      daysLeft: Math.ceil((p.expiresAt.getTime() - now.getTime()) / 86400000),
      replaceable: canReplace(p, now),
      replaceUntil: canReplace(p, now) ? new Date(p.purchasedAt.getTime() + REPLACE_WINDOW_MS).toISOString() : null,
      renewable: p.status !== "SUSPENDED",
      city: p.city,
      manual: p.source === "MANUAL",
      renewPrices: Object.fromEntries(([1, 3, 6] as const).map((m) => [m, formatFcfa(quote(1, m, { city: !!p.city, clean: p.isVip }, surcharges).total)])) as ProxyRow["renewPrices"],
    };
  });

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Mes proxies</h1>
        <Link href="/#tarifs" className="btn-primary">+ Acheter</Link>
      </div>
      {pendingOrders.map((o) => (
        <div key={o.id} className="card mb-4 border-amber-500/40 text-sm text-amber-200">
          Paiement de {formatFcfa(o.amountFcfa)} reçu — {o.fulfillment === "MANUAL_PENDING" ? "commande préparée par notre équipe, livraison sous 24h." : "livraison en cours. Le support est prévenu en cas de retard."}
        </div>
      ))}
      {rows.length === 0 ? (
        <div className="card text-center text-slate-400">Aucun proxy pour l&apos;instant. <Link href="/#tarifs" className="text-emerald-400">Commander ma première IP →</Link></div>
      ) : (
        <ProxyList proxies={rows} />
      )}
    </div>
  );
}
