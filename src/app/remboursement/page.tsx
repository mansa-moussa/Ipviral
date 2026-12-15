import { BRAND } from "@/lib/brand";

export const metadata = { title: `Politique de remboursement — ${BRAND}` };

export default function Refund() {
  return (
    <article className="mx-auto max-w-3xl space-y-4 px-5 py-16 text-[15px] leading-relaxed text-slate-600 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-ink">
      <h1 className="text-3xl font-bold tracking-tight text-ink">Politique de remboursement</h1>
      <h2>Garantie de remplacement 24h</h2>
      <p>Si une IP est bloquée sur votre plateforme cible, vous pouvez demander son remplacement gratuit depuis votre espace, pendant les <b>24 heures</b> suivant l&apos;achat. Un remplacement est inclus par IP ; la nouvelle IP est livrée sous 24 heures.</p>
      <h2>Localisation</h2>
      <p>Si la géolocalisation de l&apos;IP livrée ne correspond pas au pays ou à la ville commandés, contactez le support avec une capture d&apos;un service de géolocalisation : l&apos;IP est remplacée gratuitement.</p>
      <h2>Remboursement</h2>
      <p>Les proxies étant des services numériques livrés immédiatement, ils ne sont pas remboursables une fois livrés. Exceptions : paiement débité sans livraison sous 24 heures (remboursement intégral ou livraison au choix du client) ; double paiement pour une même commande.</p>
      <h2>Exclusions</h2>
      <p>Aucun remboursement en cas de suspension pour violation des CGU (spam, phishing, fraude, activité illégale).</p>
      <h2>Contact</h2>
      <p>Pour toute demande, contactez le support en indiquant votre email de compte et la référence de la commande.</p>
    </article>
  );
}
