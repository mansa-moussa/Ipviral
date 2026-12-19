import Link from "next/link";
import { adminCompleteRenewalAction, adminRetryAction } from "@/app/actions";
import { DeliverForm, ReplaceForm } from "@/components/AdminForms";
import { clientEmail, Kpi, Section, Table, where } from "@/components/AdminUi";
import { Submit } from "@/components/Submit";
import { Icon, Notice, PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { countryName } from "@/lib/countries";
import { db } from "@/lib/db";
import { emailReady, lastEmailFailure } from "@/lib/email";
import { durationLabel, formatFcfa } from "@/lib/pricing";
import { plural } from "@/lib/text";

export const dynamic = "force-dynamic";
const GATEWAY_FEE = 0.035;

export default async function Admin() {
  const me = await requireAdmin();
  const since30 = new Date(Date.now() - 30 * 86400000);
  const lastPayErr = await db.setting.findUnique({ where: { key: "payment.lastError" } }).then((r) => (r ? (JSON.parse(r.value) as { at: string; message: string }) : null)).catch(() => null);
  const payErrRecent = lastPayErr && Date.now() - new Date(lastPayErr.at).getTime() < 7 * 86400_000;
  const [all, month, failed, pendingReplacements, accounts, manual, messages, mailErr] = await Promise.all([
    db.order.aggregate({ where: { status: "PAID" }, _sum: { amountFcfa: true, costUsd: true }, _count: true }),
    db.order.aggregate({ where: { status: "PAID", paidAt: { gte: since30 } }, _sum: { amountFcfa: true }, _count: true }),
    db.order.findMany({ where: { status: "PAID", fulfillment: { in: ["FAILED", "NOT_STARTED", "IN_PROGRESS", "PROVIDER_PENDING"] }, paidAt: { lt: new Date(Date.now() - 2 * 60_000) } }, include: { user: true }, orderBy: { paidAt: "asc" } }),
    db.replacementRequest.findMany({ where: { status: "PENDING" }, include: { user: true, proxy: true }, orderBy: { createdAt: "asc" } }),
    db.providerAccount.findMany(),
    db.order.findMany({ where: { status: "PAID", fulfillment: "MANUAL_PENDING" }, include: { user: true, targetProxy: true, _count: { select: { proxies: true } } }, orderBy: { paidAt: "asc" } }),
    db.supportMessage.count({ where: { handledAt: null } }),
    lastEmailFailure(),
  ]);

  const revenue = all._sum.amountFcfa ?? 0;
  const fees = Math.round(revenue * GATEWAY_FEE);
  const credits = Number(all._sum.costUsd ?? 0);
  const active = accounts.filter((a) => a.isActive);
  const poolBalance = active.reduce((s, a) => s + Number(a.balanceUsd), 0);
  const poolCapacity = active.reduce((s, a) => s + Math.floor(Number(a.balanceUsd) / Number(a.costPerIpMonthUsd)), 0);

  return (
    <div className="space-y-8">
      <PageTitle title="Aperçu" sub="Ventes, livraisons et demandes en attente." />

      {!me.totpEnabledAt && <Notice tone="warn">Ce compte peut tout modifier sur le site. <Link href="/dashboard/compte/double-authentification" className="underline">Activez la double authentification</Link> pour le protéger.</Notice>}
      {!emailReady() && <Notice tone="error">Aucun service d&apos;email n&apos;est configuré : les clients ne reçoivent ni leurs identifiants, ni les liens de mot de passe oublié. <Link href="/admin/reglages" className="underline">Voir les réglages</Link></Notice>}
      {mailErr && <Notice tone="error">Le dernier email n&apos;est pas parti ({new Date(mailErr.at).toLocaleString("fr-FR")}). <Link href="/admin/reglages" className="underline">Voir l&apos;erreur</Link></Notice>}
      {messages > 0 && <Notice>{plural(messages, "message", "messages")} de clients à lire. <Link href="/admin/messages" className="underline">Ouvrir</Link></Notice>}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi k="Encaissé" v={formatFcfa(revenue)} s={`${all._count} commandes · 30 j : ${formatFcfa(month._sum.amountFcfa ?? 0)}`} />
        <Kpi k="Net après frais de paiement" v={formatFcfa(revenue - fees)} s={`~${(GATEWAY_FEE * 100).toFixed(1)} % de frais estimés`} />
        <Kpi k="Crédits fournisseur utilisés" v={`${credits.toFixed(2)} $`} s="Pris sur les comptes du pool" />
        <Kpi k="Crédits restants" v={`${poolBalance.toFixed(2)} $`} s={`${active.length}/${accounts.length} comptes actifs · ≈ ${poolCapacity} IP de 30 j`} warn={active.length === 0 || poolCapacity < 5} />
      </section>

      <>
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
                <td>{clientEmail(o.user.email)}</td><td>{o.type === "RENEW" ? "Prolongation" : "Achat"} · {o.quantity} × {where(o.city, o.countryCode)} · {durationLabel(o.durationDays)}</td><td>{formatFcfa(o.amountFcfa)}</td>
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
              <p className="text-sm"><b>{clientEmail(r.user.email)}</b> · IP {r.oldIp} · commande fournisseur {r.proxy.externalOrderId} · motif : {r.reason || "aucun"} · {r.createdAt.toLocaleString("fr-FR")}</p>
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
                <b>{clientEmail(o.user.email)}</b> · {o.type === "NEW" ? `${o._count.proxies}/${o.quantity} IP vierge(s) livrée(s)` : `prolongation de ${o.targetProxy?.ipAddress}`} ·{" "}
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
      </>
    </div>
  );
}
