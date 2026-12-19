import type { Prisma, ProxyStatus } from "@prisma/client";
import { adminSetProxyStatusAction } from "@/app/actions";
import { clientEmail, ListFilter, PAGE_SIZE, Pager, Pill, readList, Section, Table, where, type ListParams } from "@/components/AdminUi";
import { Submit } from "@/components/Submit";
import { PageTitle } from "@/components/ui";
import { VipForm } from "@/components/VipForm";
import { requireAdmin } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog-server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
const PROXY_STATUS = { ACTIVE: ["Active", "ok"], SUSPENDED: ["Suspendue", "warn"], EXPIRED: ["Expirée", "off"] } as const;

export default async function Ips({ searchParams }: { searchParams: ListParams }) {
  await requireAdmin();
  const { q, page, statut } = await readList(searchParams);
  const filter: Prisma.ProxyWhereInput = {
    ...(statut in PROXY_STATUS ? { status: statut as ProxyStatus } : {}),
    ...(q ? { OR: [{ ipAddress: { contains: q } }, { user: { email: { contains: q, mode: "insensitive" } } }, { city: { contains: q, mode: "insensitive" } }] } : {}),
  };
  const [total, proxies, cat] = await Promise.all([
    db.proxy.count({ where: filter }),
    db.proxy.findMany({ where: filter, include: { user: true, providerAccount: { select: { label: true } } }, orderBy: [{ status: "asc" }, { expiresAt: "asc" }], skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    getCatalog(),
  ]);
  return (
    <div className="space-y-8">
      <PageTitle title="IP des clients" />
      <Section title="Toutes les IP">
        <ListFilter q={q} placeholder="IP, email du client ou ville" statut={statut} options={[["ACTIVE", "Actives"], ["SUSPENDED", "Suspendues"], ["EXPIRED", "Expirées"]]} />
        {proxies.length > 0 && (
        <Table head={["Client", "Localisation", "IP", "Compte", "Expire", "Statut", ""]}>
          {proxies.map((p) => (
            <tr key={p.id}>
              <td>{clientEmail(p.user.email)}</td><td>{where(p.city, p.countryCode)}</td><td className="font-mono">{p.ipAddress}</td>
              <td>{p.isVip ? "VIP" : p.providerAccount?.label ?? p.source}</td><td>{p.expiresAt.toLocaleDateString("fr-FR")}</td><td><Pill tone={PROXY_STATUS[p.status][1]}>{PROXY_STATUS[p.status][0]}</Pill></td>
              <td>
                {p.status !== "EXPIRED" && <form action={adminSetProxyStatusAction}>
                  <input type="hidden" name="proxyId" value={p.id} />
                  <input type="hidden" name="status" value={p.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED"} />
                  <Submit className="btn-ghost btn-sm">{p.status === "SUSPENDED" ? "Réactiver" : "Suspendre"}</Submit>
                </form>}
              </td>
            </tr>
          ))}
        </Table>
        )}
        <Pager path="/admin/ip" page={page} total={total} q={q} statut={statut} />
      </Section>
      <Section title="Attribuer une IP vierge à la main">
        <VipForm countries={cat.countries.map((c) => ({ code: c.code, name: c.name }))} />
      </Section>
    </div>
  );
}
