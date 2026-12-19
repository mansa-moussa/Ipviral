import { adminHandleMessageAction } from "@/app/actions";
import { PAGE_SIZE, Pager, readList, type ListParams } from "@/components/AdminUi";
import { Submit } from "@/components/Submit";
import { PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Messages({ searchParams }: { searchParams: ListParams }) {
  await requireAdmin();
  const { page } = await readList(searchParams);
  const [total, list] = await Promise.all([
    db.supportMessage.count(),
    db.supportMessage.findMany({ orderBy: [{ handledAt: { sort: "asc", nulls: "first" } }, { createdAt: "desc" }], skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
  ]);
  return (
    <div className="space-y-6">
      <PageTitle title="Messages" sub="Envoyés depuis la page Support." />
      {list.map((m) => (
        <article key={m.id} className="panel space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">{m.subject}</h2>
            {m.handledAt ? <span className="chip tone-off">Traité</span> : <span className="chip tone-warn">À traiter</span>}
          </div>
          <p className="text-sm text-muted">{m.email}{m.userId ? ", client connecté" : ", visiteur"}, {m.createdAt.toLocaleString("fr-FR")}</p>
          <p className="text-[15px] leading-6 break-words whitespace-pre-wrap">{m.message}</p>
          <div className="flex flex-wrap gap-2">
            <a href={`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(`Re : ${m.subject}`)}`} className="btn-outline">Répondre par email</a>
            <form action={adminHandleMessageAction}><input type="hidden" name="id" value={m.id} /><Submit className="btn-ghost">{m.handledAt ? "Rouvrir" : "Marquer comme traité"}</Submit></form>
          </div>
        </article>
      ))}
      {total === 0 ? <p className="panel text-center text-[15px] text-muted">Aucun message pour le moment.</p> : <Pager path="/admin/messages" page={page} total={total} q="" />}
    </div>
  );
}
