import { adminCompleteRenewalAction, adminRetryAction, adminSetProxyStatusAction, adminSyncBalancesAction, adminSyncCatalogAction, adminUpdateAccountAction } from "@/app/actions";
import { AccountForm } from "@/components/AccountForm";
import { DeliverForm, PricesForm, ReplaceForm } from "@/components/AdminForms";
import { cookies } from "next/headers";
import { AppShell, type NavItem } from "@/components/AppShell";
import { OrderStatus } from "@/components/OrderStatus";
import { Flag, Icon, PageTitle } from "@/components/ui";
import { Submit } from "@/components/Submit";
import { VipForm } from "@/components/VipForm";
import { requireAdmin } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog-server";
import { countryName } from "@/lib/countries";
import { db } from "@/lib/db";
import { cityPrice, cleanPrice, durationLabel, formatFcfa, planPrice } from "@/lib/pricing";
import { getPrices } from "@/lib/settings";
import { isDark, THEME_COOKIE } from "@/lib/theme";

const ADMIN_NAV: NavItem[] = [
  { href: "#apercu", label: "Vue d'ensemble", icon: "grid" },
  { href: "#catalogue", label: "Catalogue IPRoyal", icon: "globe" },
  { href: "#a-traiter", label: "À traiter", icon: "alert" },
  { href: "#prix", label: "Prix de vente", icon: "plus" },
  { href: "#fournisseurs", label: "Comptes fournisseurs", icon: "refresh" },
  { href: "#vip", label: "Attribution VIP", icon: "shield" },
  { href: "#ip", label: "IP des clients", icon: "server" },
  { href: "#commandes", label: "Commandes", icon: "list" },
];

const TONE = { ok: "tone-ok", warn: "tone-warn", bad: "tone-bad", off: "tone-off", info: "tone-info" };
function Pill({ tone, children }: { tone: keyof typeof TONE; children: React.ReactNode }) {
  return <span className={`chip ${TONE[tone]}`}>{children}</span>;
}
const PROXY_STATUS = { ACTIVE: ["Active", "ok"], SUSPENDED: ["Suspendue", "warn"], EXPIRED: ["Expirée", "off"] } as const;
const REPLACE_STATUS: Record<string, [string, keyof typeof TONE]> = { DONE: ["Fait", "ok"], PENDING: ["En attente", "warn"], FAILED: ["Échec", "bad"] };
const where = (city: string | null, code: string) => <span className="inline-flex items-center gap-2"><Flag code={code} size="sm" />{city ? `${city}, ` : ""}{countryName(code)}</span>;

export const dynamic = "force-dynamic";
const GATEWAY_FEE = 0.035;

export default async function Admin() {
  const me = await requireAdmin();
  const since30 = new Date(Date.now() - 30 * 86400000);

  const lastPayErr = await db.setting.findUnique({ where: { key: "payment.lastError" } }).then((r) => (r ? (JSON.parse(r.value) as { at: string; message: string }) : null)).catch(() => null);
  const payErrRecent = lastPayErr && Date.now() - new Date(lastPayErr.at).getTime() < 7 * 86400_000;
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
    <AppShell email={me.email} name={me.name ?? null} isAdmin dark={isDark((await cookies()).get(THEME_COOKIE)?.value)} nav={ADMIN_NAV}>
    <div className="space-y-8">
      <PageTitle title="Back-office" sub="Ventes, livraisons, comptes fournisseurs et prix." />

      <section id="apercu" className="scroll-mt-24 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi k="Encaissé" v={formatFcfa(revenue)} s={`${all._count} commandes · 30 j : ${formatFcfa(month._sum.amountFcfa ?? 0)}`} />
        <Kpi k="Net après frais de paiement" v={formatFcfa(revenue - fees)} s={`~${(GATEWAY_FEE * 100).toFixed(1)} % de frais estimés`} />
        <Kpi k="Crédits fournisseur utilisés" v={`${credits.toFixed(2)} $`} s="Pris sur les comptes du pool" />
        <Kpi k="Crédits restants" v={`${poolBalance.toFixed(2)} $`} s={`${active.length}/${accounts.length} comptes actifs · ≈ ${poolCapacity} IP de 30 j`} warn={active.length === 0 || poolCapacity < 5} />
      </section>

      <Section id="catalogue" title="Catalogue IPRoyal" action={<form action={adminSyncCatalogAction}><Submit className="btn-ghost btn-sm"><Icon name="refresh" size={16} />Synchroniser maintenant</Submit></form>}>
        <p className="text-sm text-muted">
          {cat.source === "live" ? `Lu chez IPRoyal le ${new Date(cat.fetchedAt).toLocaleString("fr-FR")}, relu automatiquement toutes les 5 minutes.` : "Instantané du 15/12/2026 : ajoutez un compte IPRoyal réel au pool pour la synchronisation en direct."}
          {" "}{inStock} pays en stock sur {cat.countries.length} · durées : {cat.plans.map((p) => `${durationLabel(p.days)} (${p.priceUsd} $)`).join(", ")}.
        </p>
      </Section>

      <div id="a-traiter" className="scroll-mt-24 space-y-8">
        {payErrRecent && lastPayErr && (
          <Section title="Dernière erreur de paiement" tone="error">
            <p className="text-sm text-muted">Le {new Date(lastPayErr.at).toLocaleString("fr-FR")}, un paiement n&apos;a pas pu démarrer. Réponse de la passerelle :</p>
            <pre className="mt-3 whitespace-pre-wrap break-all rounded-xl bg-raised p-3 text-xs text-fg">{lastPayErr.message}</pre>
          </Section>
        )}
        {!payErrRecent && failed.length + pendingReplacements.length + manual.length === 0 && (
          <Section title="À traiter"><p className="flex items-center gap-2 text-sm text-muted"><Icon name="check" size={16} className="text-emerald-600 dark:text-emerald-400" />Rien à traiter : toutes les commandes payées sont livrées.</p></Section>
        )}
      {failed.length > 0 && (
        <Section title={`Payées mais non livrées (${failed.length})`} tone="error">
          <Table head={["Client", "Commande", "Montant", "Essais", "État", ""]}>
            {failed.map((o) => (
              <tr key={o.id}>
                <td>{o.user.email}</td><td>{o.type === "RENEW" ? "Prolongation" : "Achat"} · {o.quantity} × {where(o.city, o.countryCode)} · {durationLabel(o.durationDays)}</td><td>{formatFcfa(o.amountFcfa)}</td>
                <td>{o.fulfillmentTries}</td>
                <td className="max-w-xs truncate text-red-700 dark:text-red-400" title={o.fulfillmentError ?? ""}>{o.fulfillment === "PROVIDER_PENDING" ? `En attente chez le fournisseur (${o.providerOrderRef})` : o.fulfillmentError ?? o.fulfillment}</td>
                <td><form action={adminRetryAction}><input type="hidden" name="orderId" value={o.id} /><Submit className="btn-ghost btn-sm">Relancer</Submit></form></td>
              </tr>
            ))}
          </Table>
          <p className="mt-3 text-xs text-muted">Si l&apos;erreur dit « Vérifier dans IPRoyal », regardez d&apos;abord si la commande existe chez eux avant de relancer : sinon l&apos;IP serait achetée deux fois.</p>
        </Section>
      )}

      {pendingReplacements.length > 0 && (
        <Section title={`Remplacements à faire (${pendingReplacements.length})`} tone="warn">
          <p className="text-sm text-muted">IPRoyal ne remplace pas par l&apos;API : demandez une nouvelle IP à leur support, puis saisissez-la ici. Le client la reçoit par email.</p>
          {pendingReplacements.map((r) => (
            <div key={r.id} className="space-y-3 rounded-xl border border-line p-4">
              <p className="text-sm"><b>{r.user.email}</b> · IP {r.oldIp} · commande fournisseur {r.proxy.externalOrderId} · motif : {r.reason || "aucun"} · {r.createdAt.toLocaleString("fr-FR")}</p>
              <ReplaceForm requestId={r.id} />
            </div>
          ))}
        </Section>
      )}

      {manual.length > 0 && (
        <Section title={`Livraisons manuelles à faire (${manual.length})`} tone="warn">
          <p className="text-sm text-muted">IP vierges (0 % Fraud Score) et IP manuelles : achetez chez le fournisseur secondaire puis saisissez les identifiants. Le client est livré par email automatiquement.</p>
          {manual.map((o) => (
            <div key={o.id} className="space-y-3 rounded-xl border border-line p-4">
              <p className="text-sm">
                <b>{o.user.email}</b> · {o.type === "NEW" ? `${o._count.proxies}/${o.quantity} IP vierge(s) livrée(s)` : `prolongation de ${o.targetProxy?.ipAddress}`} ·{" "}
                {o.city ? `${o.city}, ` : "ville au hasard, "}{countryName(o.countryCode)} · {durationLabel(o.durationDays)} · {formatFcfa(o.amountFcfa)} · payée le {o.paidAt?.toLocaleString("fr-FR")}
              </p>
              {o.type === "NEW" ? (
                <DeliverForm orderId={o.id} />
              ) : (
                <form action={adminCompleteRenewalAction}><input type="hidden" name="orderId" value={o.id} /><Submit className="btn-primary">Prolongation faite chez le fournisseur</Submit></form>
              )}
            </div>
          ))}
        </Section>
      )}
      </div>

      <Section id="prix" title="Prix de vente">
        <PricesForm rows={cat.plans.map((p) => ({ days: p.days, label: durationLabel(p.days), price: planPrice(prices, p.days), city: cityPrice(prices, p.days), clean: cleanPrice(prices, p.days), usd: p.priceUsd }))} />
      </Section>

      <Section id="fournisseurs" title="Comptes fournisseurs" action={<form action={adminSyncBalancesAction}><Submit className="btn-ghost btn-sm"><Icon name="refresh" size={16} />Synchroniser les soldes</Submit></form>}>
        <p className="text-sm text-muted">Chaque commande est achetée sur le premier compte actif (priorité, puis crédits qui expirent le plus tôt). S&apos;il n&apos;a plus assez de solde, le site passe au suivant, puis à ProxyWing. Une prolongation se fait toujours sur le compte d&apos;origine de l&apos;IP.</p>
        <Table head={["Priorité", "Compte", "Solde", "Crédits valables jusqu'au", "IP actives", "Statut", "Synchro", ""]}>
          {accounts.map((a) => {
            const low = Number(a.balanceUsd) < Number(a.lowBalanceUsd);
            return (
              <tr key={a.id}>
                <td>
                  <form action={adminUpdateAccountAction} className="flex gap-1">
                    <input type="hidden" name="id" value={a.id} /><input type="hidden" name="op" value="priority" />
                    <input name="priority" type="number" min={0} defaultValue={a.priority} className="input h-9 w-16" />
                    <Submit className="btn-ghost btn-sm">OK</Submit>
                  </form>
                </td>
                <td><b>{a.label}</b><br /><span className="text-xs text-muted">{a.provider}</span></td>
                <td className={low ? "font-semibold text-amber-700 dark:text-amber-300" : ""}>{Number(a.balanceUsd).toFixed(2)} $</td>
                <td>
                  <form action={adminUpdateAccountAction} className="flex items-center gap-1">
                    <input type="hidden" name="id" value={a.id} /><input type="hidden" name="op" value="expiry" />
                    <input name="creditsExpireAt" type="date" defaultValue={a.creditsExpireAt?.toISOString().slice(0, 10) ?? ""} className={`input h-9 w-40 ${a.creditsExpireAt && a.creditsExpireAt.getTime() - Date.now() < 30 * 86_400_000 ? "border-amber-500 text-amber-800 dark:text-amber-300" : ""}`} />
                    <Submit className="btn-ghost btn-sm">OK</Submit>
                  </form>
                </td>
                <td>{a._count.proxies}</td>
                <td title={a.disabledReason ?? ""}>{a.isActive ? <Pill tone="ok">Actif</Pill> : <Pill tone="bad">Inactif{a.disabledReason && ` : ${a.disabledReason}`}</Pill>}</td>
                <td className="text-xs text-muted">{a.lastSyncedAt?.toLocaleString("fr-FR") ?? "jamais"}</td>
                <td>
                  <form action={adminUpdateAccountAction}>
                    <input type="hidden" name="id" value={a.id} /><input type="hidden" name="op" value="toggle" />
                    <Submit className="btn-ghost btn-sm">{a.isActive ? "Désactiver" : "Activer"}</Submit>
                  </form>
                </td>
              </tr>
            );
          })}
        </Table>
        {accounts.length === 0 && <p className="text-sm text-red-700 dark:text-red-400">Aucun compte : aucune commande ne pourra être livrée.</p>}
        <details className="rounded-xl border border-line p-4"><summary className="cursor-pointer text-sm font-semibold">Ajouter des comptes</summary><div className="mt-4"><AccountForm /></div></details>
      </Section>

      <Section id="vip" title="Attribution manuelle, IP vierge 0 % Fraud Score">
        <VipForm countries={cat.countries.map((c) => ({ code: c.code, name: c.name }))} />
      </Section>

      <Section title="Derniers remplacements">
        <Table head={["Date", "Client", "Ancienne IP", "Nouvelle IP", "Motif", "Statut"]}>
          {replacements.map((r) => (
            <tr key={r.id}><td>{r.createdAt.toLocaleString("fr-FR")}</td><td>{r.user.email}</td><td>{r.oldIp}</td><td>{r.newIp ?? "en attente"}</td><td>{r.reason}</td><td title={r.error ?? ""}><Pill tone={(REPLACE_STATUS[r.status] ?? ["", "off"])[1]}>{(REPLACE_STATUS[r.status] ?? [r.status])[0]}</Pill></td></tr>
          ))}
        </Table>
      </Section>

      <Section id="ip" title={`IP actives et suspendues (${proxies.length})`}>
        <Table head={["Client", "Localisation", "IP", "Compte", "Expire", "Statut", ""]}>
          {proxies.map((p) => (
            <tr key={p.id}>
              <td>{p.user.email}</td><td>{where(p.city, p.countryCode)}</td><td className="font-mono">{p.ipAddress}</td>
              <td>{p.isVip ? "VIP" : p.providerAccount?.label ?? p.source}</td><td>{p.expiresAt.toLocaleDateString("fr-FR")}</td><td><Pill tone={PROXY_STATUS[p.status][1]}>{PROXY_STATUS[p.status][0]}</Pill></td>
              <td>
                <form action={adminSetProxyStatusAction}>
                  <input type="hidden" name="proxyId" value={p.id} />
                  <input type="hidden" name="status" value={p.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED"} />
                  <Submit className="btn-ghost btn-sm">{p.status === "SUSPENDED" ? "Réactiver" : "Suspendre"}</Submit>
                </form>
              </td>
            </tr>
          ))}
        </Table>
      </Section>

      <Section id="commandes" title="Dernières commandes">
        <Table head={["Date", "Client", "Type", "Détail", "Montant", "Statut"]}>
          {orders.map((o) => (
            <tr key={o.id}><td>{o.createdAt.toLocaleString("fr-FR")}</td><td>{o.user.email}</td><td>{o.type === "RENEW" ? "Prolongation" : "Achat"}</td><td>{o.quantity} × {where(o.city, o.countryCode)} · {durationLabel(o.durationDays)}{o.cleanIp && " · vierge"}</td><td className="whitespace-nowrap">{formatFcfa(o.amountFcfa)}</td><td><OrderStatus o={o} /></td></tr>
          ))}
        </Table>
      </Section>
    </div>
    </AppShell>
  );
}

function Section({ id, title, action, tone, children }: { id?: string; title: string; action?: React.ReactNode; tone?: "warn" | "error"; children: React.ReactNode }) {
  const ring = tone === "error" ? "ring-1 ring-red-500/60" : tone === "warn" ? "ring-1 ring-amber-500/60" : "";
  const heading = tone ? `text-[22px] leading-7 font-bold tracking-[-0.035em] ${tone === "error" ? "text-red-600 dark:text-red-400" : "text-amber-700 dark:text-amber-300"}` : "section-title";
  return (
    <section id={id} className={`panel scroll-mt-24 space-y-4 ${ring}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className={heading}>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Kpi({ k, v, s, warn }: { k: string; v: string; s?: string; warn?: boolean }) {
  return (
    <div className={`panel ${warn ? "ring-1 ring-amber-500/60" : ""}`}>
      <p className="text-sm text-muted">{k}</p>
      <p className="metal mt-1 text-[28px] leading-9 font-bold tracking-[-0.04em] whitespace-nowrap">{v}</p>
      {s && <p className="mt-1 text-xs text-muted">{s}</p>}
    </div>
  );
}

function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="table-clean [&_td]:whitespace-nowrap">
        <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
