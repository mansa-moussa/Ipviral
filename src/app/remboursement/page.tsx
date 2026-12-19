import Link from "next/link";
import { Legal } from "@/components/Legal";

export const metadata = { title: "Politique de remboursement" };

export default function Refund() {
  return (
    <Legal title="Politique de remboursement" updated="19 décembre 2026">
      <h2>Garantie de remplacement de 24 heures</h2>
      <p>Si une IP est bloquée sur votre plateforme cible, vous pouvez demander son remplacement gratuit depuis votre espace, pendant les <b>24 heures</b> suivant l&apos;achat. Un remplacement est inclus par IP ; la nouvelle IP est livrée sous 24 heures.</p>
      <h2>Localisation</h2>
      <p>Si la géolocalisation de l&apos;IP livrée ne correspond pas au pays ou à la ville commandés, contactez le <Link href="/support">support</Link> avec une capture d&apos;un service de géolocalisation : l&apos;IP est remplacée gratuitement.</p>
      <h2>Remboursement</h2>
      <p>Les proxies étant des services numériques livrés immédiatement, ils ne sont pas remboursables une fois livrés. Exceptions : paiement débité sans livraison sous 24 heures (remboursement intégral ou livraison au choix du client) ; double paiement pour une même commande.</p>
      <h2>Exclusions</h2>
      <p>Aucun remboursement en cas de suspension pour violation des CGU (spam, phishing, fraude, activité illégale).</p>
      <h2>Contact</h2>
      <p>Pour toute demande, écrivez au <Link href="/support">support</Link> en indiquant votre email de compte et la référence de la commande.</p>
    </Legal>
  );
}
