import { adminRetryAction, adminSetProxyStatusAction, adminSyncBalancesAction, adminUpdateAccountAction } from "@/app/actions";
import { AccountForm } from "@/components/AccountForm";
import { VipForm } from "@/components/VipForm";
import { requireAdmin } from "@/lib/auth";
import { country } from "@/lib/catalog";
import { db } from "@/lib/db";
import { formatFcfa } from "@/lib/pricing";

export const dynamic = "force-dynamic";
const GATEWAY_FEE = 0.035;

export default async function Admin() {
  await requireAdmin();
  const rate = Number(process.env.USD_TO_FCFA ?? 620);
  const since30 = new Date(Date.now() - 30 * 86400000);

  const [all, month, failed, replacements, proxies, orders, accounts] = await Promise.all([
    db.order.aggregate({ where: { status: "PAID" }, _sum: { amountFcfa: true, costUsd: true }, _count: true }),
    db.order.aggregate({ where: { status: "PAID", paidAt: { gte: since30 } }, _sum: { amountFcfa: true, costUsd: true }, _count: true }),
    db.order.findMany({ where: { status: "PAID", fulfillment: { in: ["FAILED", "NOT_STARTED", "IN_PROGRESS"] } }, include: { user: true }, orderBy: { paidAt: "asc" } }),
    db.replacementRequest.findMany({ take: 20, orderBy: { createdAt: "desc" }, include: { user: true } }),
    db.proxy.findMany({ where: { status: { not: "EXPIRED" } }, include: { user: true, providerAccount: { select: { label: true } } }, orderBy: { expiresAt: "asc" }, take: 200 }),
    db.order.findMany({ take: 15, orderBy: { createdAt: "desc" }, include: { user: true } }),
    db.providerAccount.findMany({ orderBy: [{ isActive: "desc" }, { priority: "asc" }], include: { _count: { select: { proxies: { where: { status: "ACTIVE" } } } } } }),
  ]);

  const fin = (a: typeof all) => {
    const revenue = a._sum.amountFcfa ?? 0;
    const apiCost = Number(a._sum.costUsd ?? 0) * rate;
    const fees = revenue * GATEWAY_FEE;
    return { revenue, apiCostUsd: Number(a._sum.costUsd ?? 0), apiCost, fees, margin: revenue - apiCost - fees, count: a._count };
  };
  const t = fin(all), m = fin(month);
  const active = accounts.filter((a) => a.isActive);
  const poolBalance = active.reduce((s, a) => s + Number(a.balanceUsd), 0);
  const poolCapacity = active.reduce((s, a) => s + Math.floor(Number(a.balanceUsd) / Number(a.costPerIpMonthUsd)), 0);

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8">
      <h1 className="text-2xl font-bold">Back-office</h1>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi k="Encaissé (total)" v={formatFcfa(t.revenue)} s={`${t.count} commandes · 30 j : ${formatFcfa(m.revenue)}`} />
        <Kpi k="Coût API" v={`${t.apiCostUsd.toFixed(2)} $`} s={`≈ ${formatFcfa(Math.round(t.apiCost))} (1 $ = ${rate} F)`} />
        <Kpi k="Marge nette estimée" v={formatFcfa(Math.round(t.margin))} s={`après ~${(GATEWAY_FEE * 100).toFixed(1)} % frais passerelle · 30 j : ${formatFcfa(Math.round(m.margin))}`} />
        <Kpi k="Pool fournisseurs" v={`${poolBalance.toFixed(2)} $`} s={`${active.length}/${accounts.length} comptes actifs · capacité ≈ ${poolCapacity} IP-mois`} warn={active.length === 0 || poolCapacity < 5} />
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

      <section className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Pool de comptes fournisseurs</h2>
          <form action={adminSyncBalancesAction}><button className="btn-ghost py-1.5">↻ Synchroniser les soldes</button></form>
        </div>
        <p className="text-xs text-slate-400">Nouvelles commandes : comptes actifs par priorité croissante, bascule automatique si solde insuffisant. Prolongations : toujours le compte d&apos;origine de l&apos;IP, même désactivé.</p>
        <Table head={["Priorité", "Compte", "Solde", "Coût IP/mois", "IP actives", "Statut", "Synchro", ""]}>
          {accounts.map((a) => {
            const low = Number(a.balanceUsd) < Number(a.lowBalanceUsd);
            return (
              <tr key={a.id}>
                <td>
                  <form action={adminUpdateAccountAction} className="flex gap-1">
                    <input type="hidden" name="id" value={a.id} /><input type="hidden" name="op" value="priority" />
                    <input name="priority" type="number" min={0} defaultValue={a.priority} className="input w-16 py-1" />
                    <button className="btn-ghost px-2 py-1 text-xs">OK</button>
                  </form>
                </td>
                <td><b>{a.label}</b><br /><span className="text-xs text-slate-500">{a.provider}</span></td>
                <td className={low ? "text-amber-300" : ""}>{Number(a.balanceUsd).toFixed(2)} ${low && " ⚠️"}</td>
                <td>{Number(a.costPerIpMonthUsd).toFixed(2)} $</td>
                <td>{a._count.proxies}</td>
                <td>{a.isActive ? <span className="text-emerald-300">Actif</span> : <span className="text-red-300" title={a.disabledReason ?? ""}>Inactif{a.disabledReason && ` — ${a.disabledReason}`}</span>}</td>
                <td className="text-xs text-slate-500">{a.lastSyncedAt?.toLocaleString("fr-FR") ?? "jamais"}</td>
                <td>
                  <form action={adminUpdateAccountAction}>
                    <input type="hidden" name="id" value={a.id} /><input type="hidden" name="op" value="toggle" />
                    <button className="btn-ghost py-1 text-xs">{a.isActive ? "Désactiver" : "Activer"}</button>
                  </form>
                </td>
              </tr>
            );
          })}
        </Table>
        {accounts.length === 0 && <p className="text-sm text-red-300">Aucun compte : aucune commande ne pourra être livrée.</p>}
        <details className="rounded-xl border border-slate-800 p-4"><summary className="cursor-pointer text-sm font-semibold">+ Ajouter un compte</summary><div className="mt-4"><AccountForm /></div></details>
      </section>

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
        <Table head={["Client", "Pays", "IP", "Compte", "Expire", "Statut", ""]}>
          {proxies.map((p) => (
            <tr key={p.id}>
              <td>{p.user.email}</td><td>{country(p.countryCode)?.flag} {p.countryCode}</td><td className="font-mono">{p.ipAddress}</td>
              <td>{p.isVip ? "VIP" : p.providerAccount?.label ?? p.source}</td><td>{p.expiresAt.toLocaleDateString("fr-FR")}</td><td>{p.status}</td>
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
