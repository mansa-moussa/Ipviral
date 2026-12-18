import Link from "next/link";
import { Flag, HelpLink, IconBadge } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog-server";
import { countryName } from "@/lib/countries";
import { db } from "@/lib/db";
import { formatFcfa, planPrice } from "@/lib/pricing";
import { getPrices } from "@/lib/settings";

export const dynamic = "force-dynamic";

/** Accueil de l'espace client, trois cartes avec bouton : acheter, mes IP, configurer. */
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
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="page-title">Accueil</h1>
        <HelpLink href="/dashboard/guide">Guide de démarrage</HelpLink>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <Card icon="bolt" title="ISP statiques" tags={["HTTP", "SOCKS5"]} href="/dashboard/buy" cta="Acheter">
          <p className="text-lg leading-[25px] text-(--x-soft)">
            Des IP résidentielles fixes dans {inStock} pays en stock, à partir de <span className="glow font-bold whitespace-nowrap">{formatFcfa(planPrice(prices, 30))}</span> par IP
          </p>
        </Card>

        <Card icon="server" title="Mes IP" tags={[`${active} ${active > 1 ? "actives" : "active"}`]} href="/dashboard/proxies" cta="Voir">
          {ips.length === 0 ? (
            <p className="text-lg leading-[25px] text-(--x-soft)">Vous n&apos;avez pas encore d&apos;IP.</p>
          ) : (
            <ul className="space-y-2 text-[15px]">
              {ips.map((p) => (
                <li key={p.id} className="flex items-center gap-2.5">
                  <Flag code={p.countryCode} />
                  <span className="min-w-0 flex-1 truncate text-(--x-soft)">{p.city ? `${p.city}, ` : ""}{countryName(p.countryCode)}</span>
                  <span className="shrink-0 text-[13px] text-muted" title="Expire le">{p.expiresAt.toLocaleDateString("fr-FR")}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card icon="globe" title="Configurer votre proxy" tags={["iPhone", "PC"]} href="/dashboard/guide" cta="Ouvrir le guide">
          <p className="text-lg leading-[25px] text-(--x-soft)">Sur iPhone avec Shadowrocket, sur PC avec AdsPower, GoLogin ou Dolphin Anty</p>
        </Card>
      </div>
    </div>
  );
}

function Card({ icon, title, tags, href, cta, children }: { icon: "bolt" | "server" | "globe"; title: string; tags: string[]; href: string; cta: string; children: React.ReactNode }) {
  return (
    <section className="panel flex min-h-80 flex-col gap-2.5">
      <IconBadge name={icon} />
      <h2 className="section-title mt-1.5">{title}</h2>
      {children}
      <div className="mt-auto flex items-center gap-2 pt-4">
        {tags.map((t) => <span key={t} className="pill">{t}</span>)}
        <Link href={href} className="btn-primary ml-auto">{cta}</Link>
      </div>
    </section>
  );
}
