import type { Prisma } from "@prisma/client";
import { clientEmail, ListFilter, PAGE_SIZE, Pager, Pill, TONE, readList, Section, Table, where, type ListParams } from "@/components/AdminUi";
import { OrderStatus } from "@/components/OrderStatus";
import { PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { durationLabel, formatFcfa } from "@/lib/pricing";

export const dynamic = "force-dynamic";
const REPLACE_STATUS: Record<string, [string, keyof typeof TONE]> = { DONE: ["Fait", "ok"], PENDING: ["En attente", "warn"], FAILED: ["Échec", "bad"] };
const FILTERS: Record<string, [string, Prisma.OrderWhereInput]> = {
  livrees: ["Livrées", { status: "PAID", fulfillment: "DONE" }],
  "a-livrer": ["Payées, à livrer", { status: "PAID", fulfillment: { not: "DONE" } }],
  attente: ["En attente de paiement", { status: "PENDING" }],
  echec: ["Paiement échoué", { status: "FAILED" }],
};

export default async function Orders({ searchParams }: { searchParams: ListParams }) {
  await requireAdmin();
  const { q, page, statut } = await readList(searchParams);
  const filter: Prisma.OrderWhereInput = {
    ...(FILTERS[statut]?.[1] ?? {}),
    ...(q ? { OR: [{ user: { email: { contains: q, mode: "insensitive" } } }, { id: { endsWith: q.replace("#", "").toLowerCase() } }, { proxies: { some: { ipAddress: { contains: q } } } }] } : {}),
  };
  const [total, orders, replacements] = await Promise.all([
    db.order.count({ where: filter }),
    db.order.findMany({ where: filter, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE, include: { user: true } }),
    db.replacementRequest.findMany({ where: { status: { not: "PENDING" } }, take: 15, orderBy: { createdAt: "desc" }, include: { user: true } }),
  ]);
  return (
    <div className="space-y-8">
      <PageTitle title="Commandes" />
      <Section title="Toutes les commandes">
        <ListFilter q={q} placeholder="Email, numéro de commande ou IP" statut={statut} options={Object.entries(FILTERS).map(([k, [l]]) => [k, l])} />
        {orders.length > 0 && (
        <Table head={["Numéro", "Date", "Client", "Type", "Détail", "Montant", "Statut"]}>
          {orders.map((o) => (
            <tr key={o.id}><td className="font-mono">#{o.id.slice(-6).toUpperCase()}</td><td>{o.createdAt.toLocaleString("fr-FR")}</td><td>{clientEmail(o.user.email)}</td><td>{o.type === "RENEW" ? "Prolongation" : "Achat"}</td><td>{o.quantity} × {where(o.city, o.countryCode)} · {durationLabel(o.durationDays)}{o.cleanIp && " · vierge"}</td><td className="whitespace-nowrap">{formatFcfa(o.amountFcfa)}</td><td><OrderStatus o={o} /></td></tr>
          ))}
        </Table>
        )}
        <Pager path="/admin/commandes" page={page} total={total} q={q} statut={statut} />
      </Section>

      <Section title="Derniers remplacements">
        {replacements.length === 0 ? <p className="text-sm text-muted">Aucun remplacement.</p> : <Table head={["Date", "Client", "Ancienne IP", "Nouvelle IP", "Motif", "Statut"]}>
          {replacements.map((r) => (
            <tr key={r.id}><td>{r.createdAt.toLocaleString("fr-FR")}</td><td>{clientEmail(r.user.email)}</td><td>{r.oldIp}</td><td>{r.newIp ?? "en attente"}</td><td>{r.reason}</td><td title={r.error ?? ""}><Pill tone={(REPLACE_STATUS[r.status] ?? ["", "off"])[1]}>{(REPLACE_STATUS[r.status] ?? [r.status])[0]}</Pill></td></tr>
          ))}
        </Table>}
      </Section>
    </div>
  );
}
