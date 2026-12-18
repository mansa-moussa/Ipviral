import Link from "next/link";
import { ProxyList } from "@/components/ProxyList";
import { Flag, HelpLink, Icon, IconBadge, Notice } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog-server";
import { db } from "@/lib/db";
import { formatFcfa } from "@/lib/pricing";
import { toProxyRows } from "@/lib/proxyRows";
import { getPrices } from "@/lib/settings";

export const dynamic = "force-dynamic";

/** Page produit ISP, sur le modèle de la page « ISP » d'IPRoyal : commande, pays disponibles, puis les IP. */
export default async function Proxies() {
  const user = await requireUser("/dashboard/proxies");
  const [proxies, pendingOrders, prices, cat] = await Promise.all([
    db.proxy.findMany({ where: { userId: user.id }, orderBy: [{ status: "asc" }, { expiresAt: "asc" }] }),
    db.order.findMany({ where: { userId: user.id, status: "PAID", fulfillment: { not: "DONE" } } }),
    getPrices(),
    getCatalog(),
  ]);
  const inStock = cat.countries.filter((c) => c.inStock).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <IconBadge name="bolt" size={52} />
        <h1 className="page-title">Proxies ISP statiques</h1>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <Link href="/dashboard/buy" className="btn-primary">Créer une commande</Link>
        <HelpLink href="/dashboard/guide">Guide de démarrage</HelpLink>
      </div>

      {pendingOrders.map((o) => (
        <Notice key={o.id} tone="warn">
          Paiement de {formatFcfa(o.amountFcfa)} reçu : {o.fulfillment === "MANUAL_PENDING" ? "commande préparée par notre équipe, livraison sous 24 h." : "livraison en cours. Le support est prévenu en cas de retard."}
        </Notice>
      ))}

      <details className="group panel">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
          <span className="flex flex-wrap items-center gap-3"><h2 className="section-title">Pays disponibles en ce moment</h2><span className="pill">{inStock} sur {cat.countries.length}</span></span>
          <Icon name="down" size={24} className="transition-transform group-open:rotate-180" />
        </summary>
        <div className="mt-4 grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-4">
          {cat.countries.map((c) =>
            c.inStock ? (
              <Link key={c.code} href={`/dashboard/buy?country=${c.code}`} className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[15px] hover:bg-raised">
                <Flag code={c.code} size="sm" /><span className="truncate">{c.name}</span>
                <span className="ml-auto text-xs text-muted">{c.cities.filter((x) => x.inStock).length || ""}</span>
              </Link>
            ) : (
              <span key={c.code} className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[15px] text-muted">
                <Flag code={c.code} size="sm" dim /><span className="truncate">{c.name}</span><span className="ml-auto text-xs">Rupture</span>
              </span>
            ),
          )}
        </div>
      </details>

      <section className="panel space-y-5">
        <h2 className="section-title">Commandes ISP</h2>
        {proxies.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">Aucun proxy pour l&apos;instant. <Link href="/dashboard/buy" className="link">Commander ma première IP</Link></p>
        ) : (
          <ProxyList proxies={toProxyRows(proxies, prices, cat.plans)} />
        )}
      </section>
    </div>
  );
}
