import { adminRetryAction, adminSetProxyStatusAction } from "@/app/actions";
import { VipForm } from "@/components/VipForm";
import { requireAdmin } from "@/lib/auth";
import { country } from "@/lib/catalog";
import { db } from "@/lib/db";
import { formatFcfa } from "@/lib/pricing";
import { proxyProvider } from "@/lib/providers";

export const dynamic = "force-dynamic";
const GATEWAY_FEE = 0.035;

export default async function Admin() {
  await requireAdmin();
  const rate = Number(process.env.USD_TO_FCFA ?? 620);
  const lowBalance = Number(process.env.PROXYWING_LOW_BALANCE_USD ?? 20);
  const since30 = new Date(Date.now() - 30 * 86400000);

  const [all, month, failed, replacements, proxies, orders, balance] = await Promise.all([
    db.order.aggregate({ where: { status: "PAID" }, _sum: { amountFcfa: true, costUsd: true }, _count: true }),
    db.order.aggregate({ where: { status: "PAID", paidAt: { gte: since30 } }, _sum: { amountFcfa: true, costUsd: true }, _count: true }),
    db.order.findMany({ where: { status: "PAID", fulfillment: { in: ["FAILED", "NOT_STARTED", "IN_PROGRESS"] } }, include: { user: true }, orderBy: { paidAt: "asc" } }),
    db.replacementRequest.findMany({ take: 20, orderBy: { createdAt: "desc" }, include: { user: true } }),
    db.proxy.findMany({ where: { status: { not: "EXPIRED" } }, include: { user: true }, orderBy: { expiresAt: "asc" }, take: 200 }),
    db.order.findMany({ take: 15, orderBy: { createdAt: "desc" }, include: { user: true } }),
    proxyProvider().balanceUsd().catch(() => null),
  ]);

  const fin = (a: typeof all) => {
    const revenue = a._sum.amountFcfa ?? 0;
    const apiCost = Number(a._sum.costUsd ?? 0) * rate;
    const fees = revenue * GATEWAY_FEE;
    return { revenue, apiCostUsd: Number(a._sum.costUsd ?? 0), apiCost, fees, margin: revenue - apiCost - fees, count: a._count };
  };
  const t = fin(all), m = fin(month);

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8">
      <h1 className="text-2xl font-bold">Back-office</h1>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi k="Encaissé (total)" v={formatFcfa(t.revenue)} s={`${t.count} commandes · 30 j : ${formatFcfa(m.revenue)}`} />
        <Kpi k="Coût API" v={`${t.apiCostUsd.toFixed(2)} $`} s={`≈ ${formatFcfa(Math.round(t.apiCost))} (1 $ = ${rate} F)`} />
        <Kpi k="Marge nette estimée" v={formatFcfa(Math.round(t.margin))} s={`après ~${(GATEWAY_FEE * 100).toFixed(1)} % frais passerelle · 30 j : ${formatFcfa(Math.round(m.margin))}`} />
        <Kpi k="Solde ProxyWing" v={balance === null ? "indisponible" : `${balance.toFixed(2)} $`} s={balance !== null && balance < lowBalance ? `⚠️ sous le seuil de ${lowBalance} $` : `seuil d'alerte ${lowBalance} $`} warn={balance === null || balance < lowBalance} />
      </section>

      {failed.length > 0 && (
        <section className="card border-red-500/50">
          <h2 className="mb-3 font-semibold text-red-300">⚠️ Payées mais non livrées ({failed.length})</h2>
          <Table head={["Client", "Commande", "Montant", "Essais", "Erreur", ""]}>
            {failed.map((o) => (
              <tr key={o.id}>
                <td>{o.user.email}</td><td>{o.type} · {o.quantity}× {o.countryCode} · {o.durationMonths}m</td><td>{formatFcfa(o.amountFcfa)}</td>
                <td>{o.fulfillmentTries}</td><td className="max-w-xs truncate text-red-300" title={o.fulfillmentError ?? ""}>{o.fulfillmentError ?? o.fulfillment}</td>
                <td><form action={adminRetryAction}><input type="hidden" name="orderId" value={o.id} /><button className="btn-ghost py-1">Relancer</button></form></td>
              </tr>
            ))}
          </Table>
        </section>
      )}

      <section className="card">
        <h2 className="mb-3 font-semibold">Attribution manuelle / VIP (0 % Fraud Score)</h2>
        <VipForm />
      </section>

      <section className="card">
        <h2 className="mb-3 font-semibold">Demandes de remplacement</h2>
        <Table head={["Date", "Client", "Ancienne IP", "Nouvelle IP", "Motif", "Statut"]}>
          {replacements.map((r) => (
            <tr key={r.id}><td>{r.createdAt.toLocaleString("fr-FR")}</td><td>{r.user.email}</td><td>{r.oldIp}</td><td>{r.newIp ?? "—"}</td><td>{r.reason}</td><td title={r.error ?? ""}>{r.status}</td></tr>
          ))}
        </Table>
      </section>

      <section className="card">
        <h2 className="mb-3 font-semibold">IP actives / suspendues ({proxies.length})</h2>
        <Table head={["Client", "Pays", "IP", "Source", "Expire", "Statut", ""]}>
          {proxies.map((p) => (
            <tr key={p.id}>
              <td>{p.user.email}</td><td>{country(p.countryCode)?.flag} {p.countryCode}</td><td className="font-mono">{p.ipAddress}</td>
              <td>{p.isVip ? "VIP" : p.source}</td><td>{p.expiresAt.toLocaleDateString("fr-FR")}</td><td>{p.status}</td>
              <td>
                <form action={adminSetProxyStatusAction}>
                  <input type="hidden" name="proxyId" value={p.id} />
                  <input type="hidden" name="status" value={p.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED"} />
                  <button className="btn-ghost py-1 text-xs">{p.status === "SUSPENDED" ? "Réactiver" : "Suspendre"}</button>
                </form>
              </td>
            </tr>
          ))}
        </Table>
      </section>

      <section className="card">
        <h2 className="mb-3 font-semibold">Dernières commandes</h2>
        <Table head={["Date", "Client", "Type", "Détail", "Montant", "Paiement", "Livraison"]}>
          {orders.map((o) => (
            <tr key={o.id}><td>{o.createdAt.toLocaleString("fr-FR")}</td><td>{o.user.email}</td><td>{o.type}</td><td>{o.quantity}× {o.countryCode} · {o.durationMonths}m</td><td>{formatFcfa(o.amountFcfa)}</td><td>{o.status}</td><td>{o.fulfillment}</td></tr>
          ))}
        </Table>
      </section>
    </div>
  );
}

function Kpi({ k, v, s, warn }: { k: string; v: string; s?: string; warn?: boolean }) {
  return <div className={`card ${warn ? "border-amber-500/60" : ""}`}><p className="label">{k}</p><p className="text-2xl font-bold">{v}</p>{s && <p className="mt-1 text-xs text-slate-400">{s}</p>}</div>;
}

function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm [&_td]:border-t [&_td]:border-slate-800 [&_td]:px-2 [&_td]:py-2 [&_th]:px-2 [&_th]:pb-2">
        <thead className="text-xs uppercase text-slate-500"><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
