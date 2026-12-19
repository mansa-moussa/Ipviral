import Link from "next/link";
import { AutoRefresh } from "@/components/AutoRefresh";
import { Icon } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { confirmPayment, fulfillOrder } from "@/lib/orders";

export const dynamic = "force-dynamic";
export const metadata = { title: "Votre paiement" };

export default async function Return({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const id = (await searchParams).order;
  const user = await requireUser(`/checkout/return${id ? `?order=${encodeURIComponent(id)}` : ""}`);
  let order = id ? await db.order.findFirst({ where: { id, userId: user.id } }) : null;
  if (!order) return <Msg tone="bad" title="Commande introuvable" body="Elle appartient peut-être à un autre compte." cta={["/dashboard/orders", "Voir mes commandes"]} />;

  // Filet de sécurité si le webhook est en retard : on interroge nous-mêmes la passerelle.
  if (order.status === "PENDING" && order.providerTxId) {
    await confirmPayment(order.providerTxId).catch((e) => console.error("[return]", e));
    order = await db.order.findUniqueOrThrow({ where: { id: order.id } });
  }

  if (order.status === "FAILED") return <Msg tone="bad" title="Paiement non abouti" body="Aucun montant n'a été débité. Vous pouvez réessayer." cta={["/dashboard/buy", "Réessayer"]} />;
  if (order.status === "PENDING") return <Msg title="Paiement en cours de confirmation…" body="Validez le paiement sur votre téléphone si ce n'est pas encore fait. Cette page se met à jour automatiquement." refresh />;
  if (order.status === "PAID" && ["PROVIDER_PENDING", "NOT_STARTED", "FAILED"].includes(order.fulfillment) && order.fulfillmentTries < 3) {
    // Livraison en attente chez le fournisseur : chaque rafraîchissement relit la commande.
    await fulfillOrder(order.id).catch((e) => console.error("[return] livraison", e));
    order = await db.order.findUniqueOrThrow({ where: { id: order.id } });
  }
  if (order.fulfillment === "DONE") return <Msg title="C'est prêt" body={order.type === "NEW" ? "Vos proxies sont disponibles et vous ont été envoyés par email." : "Votre IP a été prolongée."} cta={[`/dashboard/orders/${order.id}`, "Voir ma commande"]} />;
  if (order.fulfillment === "MANUAL_PENDING") return <Msg title="Paiement reçu" body="Votre commande est préparée à la main par notre équipe (IP vierge vérifiée). Livraison sous 24 h maximum, par email et dans votre espace." cta={[`/dashboard/orders/${order.id}`, "Voir ma commande"]} />;
  if (order.fulfillment === "FAILED") return <Msg title="Paiement reçu, livraison en cours" body="Notre fournisseur a rencontré un souci, nous relançons automatiquement et le support est prévenu. Vous serez livré par email." cta={[`/dashboard/orders/${order.id}`, "Voir ma commande"]} />;
  return <Msg title="Paiement reçu, préparation de vos IP…" body="Cela prend en général moins de 2 minutes." refresh />;
}

function Msg({ title, body, cta, refresh, tone = "ok" }: { title: string; body?: string; cta?: [string, string]; refresh?: boolean; tone?: "ok" | "bad" }) {
  return (
    <div className="mx-auto max-w-[520px] px-5 py-20 text-center sm:py-28">
      {refresh && <AutoRefresh />}
      <div className="mx-auto mb-7 flex size-16 items-center justify-center rounded-full tile">
        {refresh ? <span className="size-8 animate-spin rounded-full border-[3px] border-white/35 border-t-white" aria-hidden /> : <Icon name={tone === "ok" ? "check" : "alert"} size={34} />}
      </div>
      <h1 className="page-title mx-auto text-center">{title}</h1>
      {body && <p className="mt-4 text-[17px] leading-7 text-slate-600">{body}</p>}
      {cta && <Link href={cta[0]} className="btn-primary mt-8 h-12 px-7 text-base">{cta[1]}</Link>}
      <p className="mt-8 text-[15px] text-slate-600">Un problème ? <Link href="/support" className="link">Écrire au support</Link></p>
    </div>
  );
}
