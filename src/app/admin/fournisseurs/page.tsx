import { adminSyncBalancesAction, adminSyncCatalogAction, adminUpdateAccountAction } from "@/app/actions";
import { AccountForm } from "@/components/AccountForm";
import { Pill, Section, Table } from "@/components/AdminUi";
import { Submit } from "@/components/Submit";
import { Icon, PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog-server";
import { db } from "@/lib/db";
import { durationLabel } from "@/lib/pricing";

export const dynamic = "force-dynamic";

export default async function Providers() {
  await requireAdmin();
  const [accounts, cat] = await Promise.all([
    db.providerAccount.findMany({ orderBy: [{ isActive: "desc" }, { priority: "asc" }], include: { _count: { select: { proxies: { where: { status: "ACTIVE" } } } } } }),
    getCatalog(),
  ]);
  const inStock = cat.countries.filter((c) => c.inStock).length;
  return (
    <div className="space-y-8">
      <PageTitle title="Fournisseurs" />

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

      <Section id="catalogue" title="Catalogue IPRoyal" action={<form action={adminSyncCatalogAction}><Submit className="btn-ghost btn-sm"><Icon name="refresh" size={16} />Synchroniser maintenant</Submit></form>}>
        <p className="text-sm text-muted">
          {cat.source === "live" ? `Lu chez IPRoyal le ${new Date(cat.fetchedAt).toLocaleString("fr-FR")}, relu automatiquement toutes les 5 minutes.` : "Instantané du 15/12/2026 : ajoutez un compte IPRoyal réel au pool pour la synchronisation en direct."}
          {" "}{inStock} pays en stock sur {cat.countries.length} · durées : {cat.plans.map((p) => `${durationLabel(p.days)} (${p.priceUsd} $)`).join(", ")}.
        </p>
      </Section>
    </div>
  );
}
