import type { Prisma } from "@prisma/client";
import Link from "next/link";
import { adminResetTotpAction } from "@/app/actions";
import { ListFilter, PAGE_SIZE, Pager, Pill, readList, Section, Table, type ListParams } from "@/components/AdminUi";
import { SubmitForm } from "@/components/SubmitForm";
import { PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatFcfa } from "@/lib/pricing";

export const dynamic = "force-dynamic";

export default async function Clients({ searchParams }: { searchParams: ListParams }) {
  await requireAdmin();
  const { q, page } = await readList(searchParams);
  const filter: Prisma.UserWhereInput = { deletedAt: null, ...(q ? { OR: [{ email: { contains: q, mode: "insensitive" } }, { name: { contains: q, mode: "insensitive" } }] } : {}) };
  const [total, users] = await Promise.all([
    db.user.count({ where: filter }),
    db.user.findMany({ where: filter, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE, include: { _count: { select: { proxies: { where: { status: "ACTIVE" } }, orders: { where: { status: "PAID" } } } } } }),
  ]);
  const paid = new Map((await db.order.groupBy({ by: ["userId"], where: { status: "PAID", userId: { in: users.map((u) => u.id) } }, _sum: { amountFcfa: true } })).map((g) => [g.userId, g._sum.amountFcfa ?? 0]));
  return (
    <div className="space-y-8">
      <PageTitle title="Clients" />
      <Section title="Tous les comptes">
        <ListFilter q={q} placeholder="Email ou nom" />
        {users.length > 0 && (
          <Table head={["Client", "Inscrit le", "Commandes payées", "Total payé", "IP actives", "Sécurité", ""]}>
            {users.map((u) => (
              <tr key={u.id}>
                <td><b className="font-semibold">{u.email}</b>{u.name && <><br /><span className="text-muted">{u.name}</span></>}</td>
                <td>{u.createdAt.toLocaleDateString("fr-FR")}</td>
                <td><Link href={`/admin/commandes?q=${encodeURIComponent(u.email)}`} className="link">{u._count.orders}</Link></td>
                <td>{formatFcfa(paid.get(u.id) ?? 0)}</td>
                <td><Link href={`/admin/ip?q=${encodeURIComponent(u.email)}`} className="link">{u._count.proxies}</Link></td>
                <td><span className="flex gap-1.5">{u.role === "ADMIN" && <Pill tone="info">Admin</Pill>}{u.emailVerifiedAt ? <Pill tone="ok">Email confirmé</Pill> : <Pill tone="off">Email à confirmer</Pill>}{u.totpEnabledAt && <Pill tone="ok">2FA</Pill>}</span></td>
                <td>{u.totpEnabledAt && u.role !== "ADMIN" && (
                  <SubmitForm action={adminResetTotpAction} submit="Retirer la 2FA" submitClassName="btn-ghost btn-sm" confirm={`Vérifiez d'abord que la demande vient bien de ${u.email}. Retirer la double authentification ?`}>
                    <input type="hidden" name="userId" value={u.id} />
                  </SubmitForm>
                )}</td>
              </tr>
            ))}
          </Table>
        )}
        <Pager path="/admin/clients" page={page} total={total} q={q} />
      </Section>
    </div>
  );
}
