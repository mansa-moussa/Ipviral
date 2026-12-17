import Link from "next/link";
import { Flag, HelpLink, Icon, IconBadge } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog-server";
import { countryName } from "@/lib/countries";
import { db } from "@/lib/db";
import { formatFcfa, planPrice } from "@/lib/pricing";
import { getPrices } from "@/lib/settings";

export const dynamic = "force-dynamic";

/** Accueil de l'espace client, sur le modèle de la page Home d'IPRoyal : cartes produit avec bouton d'achat. */
export default async function Overview() {
  const user = await requireUser("/dashboard");
  const [active, ips, cat, prices] = await Promise.all([
    db.proxy.count({ where: { userId: user.id, status: "ACTIVE" } }),
    db.proxy.findMany({ where: { userId: user.id, status: "ACTIVE" }, orderBy: { expiresAt: "asc" }, take: 3 }),
    getCatalog(),
    getPrices(),
  ]);
  const inStock = cat.countries.filter((c) => c.inStock).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="page-title">Accueil</h1>
        <HelpLink href="/dashboard/guide">Guide de démarrage</HelpLink>
      </div>

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        <Card icon="bolt" title="ISP statiques" sub={<span className="text-accent">à partir de {formatFcfa(planPrice(prices, 30))} / IP</span>}>
          <ul className="space-y-2 text-sm">
            {[`IP résidentielles fixes dans ${inStock} pays en stock`, "Ciblage par pays et par ville", "HTTP et SOCKS5, bande passante illimitée"].map((t) => (
              <li key={t} className="flex gap-2.5"><Icon name="check" size={16} className="mt-0.5 shrink-0 text-accent" />{t}</li>
            ))}
          </ul>
          <Link href="/dashboard/buy" className="btn-primary mt-auto w-full">Acheter</Link>
        </Card>

        <Card icon="server" title="Mes IP" sub={<span className="text-muted">{active} IP {active > 1 ? "actives" : "active"}</span>}>
          {ips.length === 0 ? (
            <p className="text-sm text-muted">Vous n&apos;avez pas encore d&apos;IP.</p>
          ) : (
            <ul className="space-y-2.5 text-sm">
              {ips.map((p) => (
                <li key={p.id} className="flex items-center gap-2.5">
                  <Flag code={p.countryCode} />
                  <span className="min-w-0 flex-1 truncate">{p.city ? `${p.city}, ` : ""}{countryName(p.countryCode)}</span>
                  <span className="shrink-0 text-xs text-muted">jusqu&apos;au {p.expiresAt.toLocaleDateString("fr-FR")}</span>
                </li>
              ))}
            </ul>
          )}
          <Link href="/dashboard/proxies" className="btn-ghost mt-auto w-full">Voir mes proxies</Link>
        </Card>

        <Card icon="globe" title="Configurer votre proxy">
          <p className="text-sm leading-relaxed text-muted">Sur iPhone avec Super Proxy ou Shadowrocket pour TikTok. Sur PC avec AdsPower, GoLogin, Multilogin ou Dolphin Anty pour YouTube.</p>
          <Link href="/dashboard/guide" className="btn-ghost mt-auto w-full">Ouvrir le guide</Link>
        </Card>
      </div>
    </div>
  );
}

function Card({ icon, title, sub, children }: { icon: "bolt" | "server" | "globe"; title: string; sub?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="panel flex flex-col gap-5 p-6">
      <div className="flex items-center gap-3">
        <IconBadge name={icon} />
        <div>
          <h2 className="text-xl font-medium">{title}</h2>
          {sub && <p className="text-xs">{sub}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}
