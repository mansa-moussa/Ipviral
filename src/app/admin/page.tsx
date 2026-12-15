import { adminCompleteRenewalAction, adminRetryAction, adminSetProxyStatusAction, adminSyncBalancesAction, adminSyncCatalogAction, adminUpdateAccountAction } from "@/app/actions";
import { AccountForm } from "@/components/AccountForm";
import { DeliverForm, PricesForm, ReplaceForm } from "@/components/AdminForms";
import { Icon } from "@/components/ui";
import { VipForm } from "@/components/VipForm";
import { requireAdmin } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog-server";
import { countryName } from "@/lib/countries";
import { db } from "@/lib/db";
import { durationLabel, formatFcfa, planPrice } from "@/lib/pricing";
import { getPrices } from "@/lib/settings";

export const dynamic = "force-dynamic";
const GATEWAY_FEE = 0.035;

export default async function Admin() {
  await requireAdmin();
  const since30 = new Date(Date.now() - 30 * 86400000);

  const [all, month, failed, pendingReplacements, replacements, proxies, orders, accounts, manual, prices, cat] = await Promise.all([
    db.order.aggregate({ where: { status: "PAID" }, _sum: { amountFcfa: true, costUsd: true }, _count: true }),
    db.order.aggregate({ where: { status: "PAID", paidAt: { gte: since30 } }, _sum: { amountFcfa: true }, _count: true }),
    db.order.findMany({ where: { status: "PAID", fulfillment: { in: ["FAILED", "NOT_STARTED", "IN_PROGRESS", "PROVIDER_PENDING"] }, paidAt: { lt: new Date(Date.now() - 2 * 60_000) } }, include: { user: true }, orderBy: { paidAt: "asc" } }),
    db.replacementRequest.findMany({ where: { status: "PENDING" }, include: { user: true, proxy: true }, orderBy: { createdAt: "asc" } }),
    db.replacementRequest.findMany({ where: { status: { not: "PENDING" } }, take: 15, orderBy: { createdAt: "desc" }, include: { user: true } }),
    db.proxy.findMany({ where: { status: { not: "EXPIRED" } }, include: { user: true, providerAccount: { select: { label: true } } }, orderBy: { expiresAt: "asc" }, take: 200 }),
    db.order.findMany({ take: 15, orderBy: { createdAt: "desc" }, include: { user: true } }),
    db.providerAccount.findMany({ orderBy: [{ isActive: "desc" }, { priority: "asc" }], include: { _count: { select: { proxies: { where: { status: "ACTIVE" } } } } } }),
    db.order.findMany({ where: { status: "PAID", fulfillment: "MANUAL_PENDING" }, include: { user: true, targetProxy: true, _count: { select: { proxies: true } } }, orderBy: { paidAt: "asc" } }),
    getPrices(),
    getCatalog(),
  ]);

  const revenue = all._sum.amountFcfa ?? 0;
  const fees = Math.round(revenue * GATEWAY_FEE);
  const credits = Number(all._sum.costUsd ?? 0);
  const active = accounts.filter((a) => a.isActive);
  const poolBalance = active.reduce((s, a) => s + Number(a.balanceUsd), 0);
  const poolCapacity = active.reduce((s, a) => s + Math.floor(Number(a.balanceUsd) / Number(a.costPerIpMonthUsd)), 0);
  const inStock = cat.countries.filter((c) => c.inStock).length;

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-5 py-10">
      <h1 className="text-2xl font-bold tracking-tight">Back-office</h1>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi k="Encaissé" v={formatFcfa(revenue)} s={`${all._count} commandes · 30 j : ${formatFcfa(month._sum.amountFcfa ?? 0)}`} />
        <Kpi k="Net après frais de paiement" v={formatFcfa(revenue - fees)} s={`~${(GATEWAY_FEE * 100).toFixed(1)} % de frais estimés`} />
        <Kpi k="Crédits fournisseur utilisés" v={`${credits.toFixed(2)} $`} s="Pris sur les comptes du pool" />
        <Kpi k="Crédits restants" v={`${poolBalance.toFixed(2)} $`} s={`${active.length}/${accounts.length} comptes actifs · ≈ ${poolCapacity} IP de 30 j`} warn={active.length === 0 || poolCapacity < 5} />
      </section>

      <Section title="Catalogue IPRoyal" action={<form action={adminSyncCatalogAction}><button className="btn-ghost btn-sm"><Icon name="refresh" size={16} />Synchroniser maintenant</button></form>}>
        <p className="text-sm text-slate-600">
          {cat.source === "live" ? `Lu chez IPRoyal le ${new Date(cat.fetchedAt).toLocaleString("fr-FR")}, relu automatiquement toutes les 5 minutes.` : "Instantané du 15/12/2026 : ajoutez un compte IPRoyal réel au pool pour la synchronisation en direct."}
          {" "}{inStock} pays en stock sur {cat.countries.length} · durées : {cat.plans.map((p) => `${durationLabel(p.days)} (${p.priceUsd} $)`).join(", ")}.
        </p>
      </Section>

      {failed.length > 0 && (
        <Section title={`Payées mais non livrées (${failed.length})`} tone="error">
          <Table head={["Client", "Commande", "Montant", "Essais", "État", ""]}>
            {failed.map((o) => (
              <tr key={o.id}>
                <td>{o.user.email}</td><td>{o.type} · {o.quantity}× {o.countryCode} · {durationLabel(o.durationDays)}</td><td>{formatFcfa(o.amountFcfa)}</td>
                <td>{o.fulfillmentTries}</td>
                <td className="max-w-xs truncate text-red-700" title={o.fulfillmentError ?? ""}>{o.fulfillment === "PROVIDER_PENDING" ? `En attente chez le fournisseur (${o.providerOrderRef})` : o.fulfillmentError ?? o.fulfillment}</td>
                <td><form action={adminRetryAction}><input type="hidden" name="orderId" value={o.id} /><button className="btn-ghost btn-sm">Relancer</button></form></td>
              </tr>
            ))}
          </Table>
          <p className="mt-3 text-xs text-slate-500">Si l&apos;erreur dit « Vérifier dans IPRoyal », regardez d&apos;abord si la commande existe chez eux avant de relancer : sinon l&apos;IP serait achetée deux fois.</p>
        </Section>
      )}

      {pendingReplacements.length > 0 && (
        <Section title={`Remplacements à faire (${pendingReplacements.length})`} tone="warn">
          <p className="text-sm text-slate-600">IPRoyal ne remplace pas par l&apos;API : demandez une nouvelle IP à leur support, puis saisissez-la ici. Le client la reçoit par email.</p>
          {pendingReplacements.map((r) => (
            <div key={r.id} className="space-y-3 rounded-xl border border-slate-200 p-4">
              <p className="text-sm"><b>{r.user.email}</b> · IP {r.oldIp} · commande fournisseur {r.proxy.externalOrderId} · motif : {r.reason || "aucun"} · {r.createdAt.toLocaleString("fr-FR")}</p>
              <ReplaceForm requestId={r.id} />
            </div>
          ))}
        </Section>
      )}

      {manual.length > 0 && (
        <Section title={`Livraisons manuelles à faire (${manual.length})`} tone="warn">
          <p className="text-sm text-slate-600">IP vierges (0 % Fraud Score) et IP manuelles : achetez chez le fournisseur secondaire puis saisissez les identifiants. Le client est livré par email automatiquement.</p>
          {manual.map((o) => (
            <div key={o.id} className="space-y-3 rounded-xl border border-slate-200 p-4">
              <p className="text-sm">
                <b>{o.user.email}</b> · {o.type === "NEW" ? `${o._count.proxies}/${o.quantity} IP vierge(s) livrée(s)` : `prolongation de ${o.targetProxy?.ipAddress}`} ·{" "}
                {o.city ? `${o.city}, ` : "ville au hasard, "}{countryName(o.countryCode)} · {durationLabel(o.durationDays)} · {formatFcfa(o.amountFcfa)} · payée le {o.paidAt?.toLocaleString("fr-FR")}
              </p>
              {o.type === "NEW" ? (
                <DeliverForm orderId={o.id} />
              ) : (
                <form action={adminCompleteRenewalAction}><input type="hidden" name="orderId" value={o.id} /><button className="btn-primary">Prolongation faite chez le fournisseur</button></form>
              )}
            </div>
          ))}
        </Section>
      )}

      <Section title="Prix de vente">
        <p className="text-sm text-slate-600">Les durées sont celles d&apos;IPRoyal. Les remises volume (11 % dès 3 IP, 17 % dès 5 IP) s&apos;appliquent automatiquement.</p>
        <PricesForm plans={cat.plans.map((p) => ({ days: p.days, label: durationLabel(p.days), price: planPrice(prices, p.days), usd: p.priceUsd }))} city={prices.city} clean={prices.clean} />
      </Section>

      <Section title="Pool de comptes fournisseurs" action={<form action={adminSyncBalancesAction}><button className="btn-ghost btn-sm"><Icon name="refresh" size={16} />Synchroniser les soldes</button></form>}>
        <p className="text-sm text-slate-600">Nouvelles commandes : comptes actifs par priorité croissante, bascule automatique si le solde ne suffit pas. Prolongations : toujours le compte d&apos;origine de l&apos;IP, même désactivé.</p>
        <Table head={["Priorité", "Compte", "Solde", "Coût IP / 30 j", "IP actives", "Statut", "Synchro", ""]}>
          {accounts.map((a) => {
            const low = Number(a.balanceUsd) < Number(a.lowBalanceUsd);
            return (
              <tr key={a.id}>
                <td>
                  <form action={adminUpdateAccountAction} className="flex gap-1">
                    <input type="hidden" name="id" value={a.id} /><input type="hidden" name="op" value="priority" />
                    <input name="priority" type="number" min={0} defaultValue={a.priority} className="input h-9 w-16" />
                    <button className="btn-ghost btn-sm">OK</button>
                  </form>
                </td>
                <td><b>{a.label}</b><br /><span className="text-xs text-slate-500">{a.provider}</span></td>
                <td className={low ? "font-semibold text-amber-700" : ""}>{Number(a.balanceUsd).toFixed(2)} $</td>
                <td>{Number(a.costPerIpMonthUsd).toFixed(2)} $</td>
                <td>{a._count.proxies}</td>
                <td>{a.isActive ? <span className="text-emerald-700">Actif</span> : <span className="text-red-700" title={a.disabledReason ?? ""}>Inactif{a.disabledReason && ` : ${a.disabledReason}`}</span>}</td>
                <td className="text-xs text-slate-500">{a.lastSyncedAt?.toLocaleString("fr-FR") ?? "jamais"}</td>
                <td>
                  <form action={adminUpdateAccountAction}>
                    <input type="hidden" name="id" value={a.id} /><input type="hidden" name="op" value="toggle" />
                    <button className="btn-ghost btn-sm">{a.isActive ? "Désactiver" : "Activer"}</button>
                  </form>
                </td>
              </tr>
            );
          })}
        </Table>
        {accounts.length === 0 && <p className="text-sm text-red-700">Aucun compte : aucune commande ne pourra être livrée.</p>}
        <details className="rounded-xl border border-slate-200 p-4"><summary className="cursor-pointer text-sm font-semibold">Ajouter un compte</summary><div className="mt-4"><AccountForm /></div></details>
      </Section>

      <Section title="Attribution manuelle / VIP (0 % Fraud Score)">
        <VipForm countries={cat.countries.map((c) => ({ code: c.code, name: c.name }))} />
      </Section>

      <Section title="Derniers remplacements">
        <Table head={["Date", "Client", "Ancienne IP", "Nouvelle IP", "Motif", "Statut"]}>
          {replacements.map((r) => (
            <tr key={r.id}><td>{r.createdAt.toLocaleString("fr-FR")}</td><td>{r.user.email}</td><td>{r.oldIp}</td><td>{r.newIp ?? "en attente"}</td><td>{r.reason}</td><td title={r.error ?? ""}>{r.status}</td></tr>
          ))}
        </Table>
      </Section>

      <Section title={`IP actives et suspendues (${proxies.length})`}>
        <Table head={["Client", "Localisation", "IP", "Compte", "Expire", "Statut", ""]}>
          {proxies.map((p) => (
            <tr key={p.id}>
              <td>{p.user.email}</td><td>{p.city ? `${p.city}, ` : ""}{p.countryCode}</td><td className="font-mono">{p.ipAddress}</td>
              <td>{p.isVip ? "VIP" : p.providerAccount?.label ?? p.source}</td><td>{p.expiresAt.toLocaleDateString("fr-FR")}</td><td>{p.status}</td>
              <td>
                <form action={adminSetProxyStatusAction}>
                  <input type="hidden" name="proxyId" value={p.id} />
                  <input type="hidden" name="status" value={p.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED"} />
                  <button className="btn-ghost btn-sm">{p.status === "SUSPENDED" ? "Réactiver" : "Suspendre"}</button>
                </form>
              </td>
            </tr>
          ))}
        </Table>
      </Section>

      <Section title="Dernières commandes">
        <Table head={["Date", "Client", "Type", "Détail", "Montant", "Paiement", "Livraison"]}>
          {orders.map((o) => (
            <tr key={o.id}><td>{o.createdAt.toLocaleString("fr-FR")}</td><td>{o.user.email}</td><td>{o.type}</td><td>{o.quantity}× {o.city ? `${o.city}, ` : ""}{o.countryCode} · {durationLabel(o.durationDays)}{o.cleanIp && " · vierge"}</td><td>{formatFcfa(o.amountFcfa)}</td><td>{o.status}</td><td>{o.fulfillment}</td></tr>
          ))}
        </Table>
      </Section>
    </div>
  );
}

function Section({ title, action, tone, children }: { title: string; action?: React.ReactNode; tone?: "warn" | "error"; children: React.ReactNode }) {
  const border = tone === "error" ? "border-red-300" : tone === "warn" ? "border-amber-300" : "border-slate-200";
  return (
    <section className={`space-y-4 rounded-2xl border bg-white p-6 ${border}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className={`font-semibold ${tone === "error" ? "text-red-700" : tone === "warn" ? "text-amber-800" : ""}`}>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Kpi({ k, v, s, warn }: { k: string; v: string; s?: string; warn?: boolean }) {
  return (
    <div className={`card ${warn ? "border-amber-300" : ""}`}>
      <p className="text-sm text-slate-500">{k}</p>
      <p className="mt-1 text-2xl font-bold tracking-tight">{v}</p>
      {s && <p className="mt-1 text-xs text-slate-500">{s}</p>}
    </div>
  );
}

function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="table-clean">
        <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
