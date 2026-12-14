import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { confirmPayment } from "@/lib/orders";

export const dynamic = "force-dynamic";

export default async function Return({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const user = await requireUser();
  const id = (await searchParams).order;
  let order = id ? await db.order.findFirst({ where: { id, userId: user.id } }) : null;
  if (!order) return <Msg title="Commande introuvable" />;

  // Filet de sécurité si le webhook est en retard : on interroge nous-mêmes la passerelle.
  if (order.status === "PENDING" && order.providerTxId) {
    await confirmPayment(order.providerTxId).catch((e) => console.error("[return]", e));
    order = await db.order.findUniqueOrThrow({ where: { id: order.id } });
  }

  if (order.status === "FAILED") return <Msg title="Paiement non abouti" body="Aucun montant n'a été débité. Vous pouvez réessayer." cta={["/dashboard/buy", "Réessayer"]} />;
  if (order.status === "PENDING") return <Msg title="Paiement en cours de confirmation…" body="Validez le paiement sur votre téléphone si ce n'est pas encore fait. Cette page se met à jour automatiquement." refresh />;
  if (order.fulfillment === "DONE") return <Msg title="✅ C'est prêt !" body={order.type === "NEW" ? "Vos proxies sont disponibles et vous ont été envoyés par email." : "Votre IP a été prolongée."} cta={[`/dashboard/orders/${order.id}`, "Voir ma commande"]} />;
  if (order.fulfillment === "MANUAL_PENDING") return <Msg title="✅ Paiement reçu" body="Votre commande est préparée à la main par notre équipe (IP vierge vérifiée). Livraison sous 24h maximum, par email et dans votre espace." cta={[`/dashboard/orders/${order.id}`, "Voir ma commande"]} />;
  if (order.fulfillment === "FAILED") return <Msg title="Paiement reçu — livraison en cours" body="Notre fournisseur a rencontré un souci, nous relançons automatiquement et le support est prévenu. Vous serez livré par email." cta={[`/dashboard/orders/${order.id}`, "Voir ma commande"]} />;
  return <Msg title="Paiement reçu, préparation de vos IP…" refresh />;
}

function Msg({ title, body, cta, refresh }: { title: string; body?: string; cta?: [string, string]; refresh?: boolean }) {
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      {refresh && <meta httpEquiv="refresh" content="4" />}
      <h1 className="text-2xl font-bold">{title}</h1>
      {body && <p className="mt-3 text-slate-300">{body}</p>}
      {cta && <Link href={cta[0]} className="btn-primary mt-6">{cta[1]}</Link>}
    </div>
  );
}
